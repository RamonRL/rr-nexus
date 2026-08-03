"use client";

import { useEffect, useState } from "react";

/**
 * Cronómetros que sobreviven a que iOS suspenda la app.
 *
 * En iOS, cuando la app pasa a segundo plano o se bloquea la pantalla, **el
 * proceso entero se suspende**: no es que los timers se ralenticen, es que dejan
 * de existir. Mover el cronómetro a un Web Worker tampoco sirve, porque el worker
 * se suspende con todo lo demás. E iOS puede además matar la app y relanzarla.
 *
 * La consecuencia es la regla que gobierna este fichero: **nunca se cuentan
 * ticks**. Lo único que guarda el estado es "qué hora es", y el tiempo
 * transcurrido se **deriva en el render** restando el instante de arranque. Al
 * volver de dos minutos en segundo plano, el número es correcto en el primer
 * frame, y cambiar de cronómetro no necesita ningún efecto que resincronice.
 */

/** Segundos transcurridos desde `startedAtMs`. `null` congela el contador a 0. */
export function useElapsedSeconds(startedAtMs: number | null): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (startedAtMs == null) return;

    // El intervalo solo mueve el reloj; el valor mostrado se deriva abajo.
    const tick = () => setNow(Date.now());
    const id = window.setInterval(tick, 500);

    // Al volver a primer plano se corrige antes de pintar nada.
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("pageshow", tick);
    window.addEventListener("focus", tick);

    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("pageshow", tick);
      window.removeEventListener("focus", tick);
    };
  }, [startedAtMs]);

  if (startedAtMs == null) return 0;
  return Math.max(0, Math.floor((now - startedAtMs) / 1000));
}

export type CountdownState = {
  /** Segundos que faltan. Cero cuando ya venció. */
  remaining: number;
  /** Segundos que han pasado desde que venció; 0 si aún no ha vencido. */
  overdue: number;
  done: boolean;
  /** De 0 a 1, para pintar el anillo de progreso. */
  progress: number;
};

/**
 * Cuenta atrás de descanso, también derivada de un instante persistido.
 *
 * Cuando la cuenta vence estando la app en segundo plano, al volver **no se
 * reanuda una cuenta falsa**: se informa de cuánto hace que terminó. Reanudarla
 * sería mentir sobre el descanso que has hecho de verdad.
 */
export function useCountdown(
  startedAtMs: number | null,
  durationSec: number,
): CountdownState {
  const elapsed = useElapsedSeconds(startedAtMs);

  if (startedAtMs == null || durationSec <= 0) {
    return { remaining: 0, overdue: 0, done: true, progress: 1 };
  }

  const remaining = Math.max(0, durationSec - elapsed);
  return {
    remaining,
    overdue: Math.max(0, elapsed - durationSec),
    done: remaining === 0,
    progress: Math.min(1, elapsed / durationSec),
  };
}
