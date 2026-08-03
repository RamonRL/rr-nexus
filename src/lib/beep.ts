"use client";

/**
 * El avisador de fin de descanso.
 *
 * Tres decisiones, todas forzadas por iOS:
 *
 * 1. **El tono se genera con un oscilador**, no se descarga un mp3. Así no hay
 *    fichero que cachear ni que falle sin cobertura, que es justo cuando más
 *    falta hace que suene.
 *
 * 2. **`navigator.audioSession.type = "playback"`.** Sin esto, el interruptor de
 *    silencio del iPhone mutea el audio de la Web Audio API — y en un gimnasio
 *    el móvil está en silencio siempre. Es una API solo de WebKit, así que se
 *    aplica si existe y no pasa nada si no.
 *
 * 3. **Hay que desbloquear el contexto dentro de un gesto real.** El
 *    `AudioContext` nace suspendido y solo puede reanudarse desde un toque. Se
 *    hace al empezar la sesión, y a partir de ahí los pitidos ya no necesitan
 *    interacción.
 *
 * Con la app en segundo plano el audio es poco fiable en iOS (el contexto se
 * suspende), así que esto no promete sonar con la pantalla apagada. No hay
 * vibración: WebKit nunca implementó la Vibration API.
 */

let context: AudioContext | null = null;

type AudioSessionCapableNavigator = Navigator & {
  audioSession?: { type: string };
};

/**
 * Prepara el audio. Debe llamarse **desde un manejador de un gesto del usuario**
 * (el botón de empezar la sesión). Es idempotente.
 */
export async function unlockAudio(): Promise<boolean> {
  if (typeof window === "undefined") return false;

  try {
    // Declarar la intención antes de crear el contexto: así el interruptor de
    // silencio no lo mutea.
    const nav = navigator as AudioSessionCapableNavigator;
    if (nav.audioSession) nav.audioSession.type = "playback";

    if (!context) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return false;
      context = new Ctor();
    }

    if (context.state === "suspended") await context.resume();
    return context.state === "running";
  } catch {
    return false;
  }
}

/**
 * Dos pitidos cortos ascendentes. Corto a propósito: en un gimnasio con música
 * alta, una alarma larga molesta más de lo que informa.
 */
export function playRestFinished(): void {
  playTones([
    { frequency: 880, at: 0, duration: 0.12 },
    { frequency: 1320, at: 0.16, duration: 0.18 },
  ]);
}

/** Un tono único y más grave, para avisar de un récord. */
export function playRecord(): void {
  playTones([
    { frequency: 660, at: 0, duration: 0.1 },
    { frequency: 990, at: 0.11, duration: 0.1 },
    { frequency: 1480, at: 0.22, duration: 0.26 },
  ]);
}

function playTones(
  tones: { frequency: number; at: number; duration: number }[],
): void {
  if (!context || context.state !== "running") return;

  const now = context.currentTime;
  for (const tone of tones) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = tone.frequency;

    // Envolvente suave: un tono cuadrado a volumen pleno suena a error de sistema.
    const start = now + tone.at;
    const end = start + tone.duration;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.25, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(end + 0.02);
  }
}

/** Si el audio está listo, para poder avisar de que no sonará. */
export function isAudioReady(): boolean {
  return context?.state === "running";
}
