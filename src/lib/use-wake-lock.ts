"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Mantiene la pantalla encendida mientras dura una sesión de entrenamiento.
 *
 * Tiene más trampas de las que parece, y todas vienen de iOS:
 *
 * - La API existe desde Safari 16.4, pero **en apps instaladas en la pantalla de
 *   inicio devolvía un sentinel válido y dejaba que la pantalla se apagara
 *   igual**. Fue un bug de WebKit de dos años (254545), corregido en iOS 18.4.
 *   No hay forma de detectarlo por código: la promesa se resuelve bien. Por eso
 *   lo que se expone es "lo hemos pedido y no ha fallado", y la interfaz no
 *   promete más de lo que puede saber.
 *
 * - **El sentinel se libera solo** cada vez que el documento se oculta. Hay que
 *   volver a pedirlo al regresar, y no basta con `visibilitychange`: iOS reanuda
 *   las apps instaladas por rutas donde ese evento ha sido poco fiable, así que
 *   se escucha también `pageshow` y `focus`.
 *
 * - **Falla con Modo de Bajo Consumo activado**, con `NotAllowedError`. Eso no se
 *   esconde: se devuelve `rechazado` para poder avisar, que es mejor que dejar
 *   que se descubra a mitad de serie.
 *
 * El truco del `<video>` oculto y en bucle **no** se implementa: nunca mantuvo la
 * pantalla encendida en iPhone, solo la sesión de audio.
 */

export type WakeLockStatus = "no-soportado" | "inactivo" | "activo" | "rechazado";

type Sentinel = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: string, listener: () => void) => void;
};

const supported = () => typeof navigator !== "undefined" && "wakeLock" in navigator;

export function useWakeLock(active: boolean): {
  status: WakeLockStatus;
  supported: boolean;
} {
  // `held` es lo único que hace falta guardar; el estado visible se deriva.
  const [held, setHeld] = useState(false);
  const [rejected, setRejected] = useState(false);
  const sentinelRef = useRef<Sentinel | null>(null);

  const acquire = useCallback(async () => {
    if (!supported()) return;
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    if (sentinelRef.current && !sentinelRef.current.released) return;

    try {
      const api = (
        navigator as unknown as {
          wakeLock: { request: (type: "screen") => Promise<Sentinel> };
        }
      ).wakeLock;

      const sentinel = await api.request("screen");
      sentinelRef.current = sentinel;
      setHeld(true);
      setRejected(false);

      // Se dispara también cuando lo suelta el sistema al ocultarse el documento.
      sentinel.addEventListener("release", () => {
        sentinelRef.current = null;
        setHeld(false);
      });
    } catch {
      // Lo más habitual: Modo de Bajo Consumo.
      sentinelRef.current = null;
      setHeld(false);
      setRejected(true);
    }
  }, []);

  /**
   * Suelta el bloqueo sin tocar el estado de React. Es importante que no llame a
   * `setState`: se invoca desde la limpieza del efecto, y hacerlo ahí provoca
   * renders en cascada. No hace falta, además, porque el estado visible se deriva
   * de `active` más abajo, y porque soltar el sentinel dispara su propio evento
   * `release`, que ya pone `held` a false de forma asíncrona.
   */
  const releaseSentinel = useCallback(() => {
    const sentinel = sentinelRef.current;
    sentinelRef.current = null;
    if (sentinel && !sentinel.released) void sentinel.release().catch(() => {});
  }, []);

  useEffect(() => {
    if (!supported() || !active) return;

    // El linter no puede ver a través del `await`: dentro de `acquire` no hay
    // ningún setState antes de `await api.request(...)`, así que ninguno ocurre
    // de forma síncrona en el cuerpo del efecto. Es un falso positivo.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void acquire();

    // Al volver a primer plano hay que volver a pedirlo: el sistema ya lo soltó.
    const reacquire = () => {
      if (document.visibilityState === "visible") void acquire();
    };
    document.addEventListener("visibilitychange", reacquire);
    window.addEventListener("pageshow", reacquire);
    window.addEventListener("focus", reacquire);

    return () => {
      document.removeEventListener("visibilitychange", reacquire);
      window.removeEventListener("pageshow", reacquire);
      window.removeEventListener("focus", reacquire);
      releaseSentinel();
    };
  }, [active, acquire, releaseSentinel]);

  // El estado se deriva: con la sesión parada da igual lo que valiera `held`.
  const status: WakeLockStatus = !supported()
    ? "no-soportado"
    : !active
      ? "inactivo"
      : held
        ? "activo"
        : rejected
          ? "rechazado"
          : "inactivo";

  return { status, supported: supported() };
}
