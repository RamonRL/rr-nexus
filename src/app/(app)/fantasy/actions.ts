"use server";

import { revalidatePath } from "next/cache";
import { syncFantasy, syncFantasyLight } from "@/db/fantasy-ingest";
import { secondsSinceLastSync } from "@/db/fantasy-ingest";
import { getFantasyManagerProfile, type ManagerProfile } from "@/db/fantasy-queries";
import { getCurrentUser } from "@/lib/auth-server";

/**
 * Refresco de la sección Fantasy a demanda.
 *
 * El cron nocturno captura todo una vez al día, pero los movimientos de la liga
 * ocurren de nueve de la mañana a once de la noche y las pujas del mercado se
 * borran al cerrar. Esta acción existe para que mirar la app sea suficiente
 * para tener el dato fresco, sin depender de infraestructura externa.
 *
 * Corre **la captura ligera**: tres peticiones a LaLiga en vez de dieciocho.
 * Lo caro —el catálogo entero, las plantillas de los ocho participantes— sigue
 * siendo cosa del cron, porque cambia una vez al día y no merece el coste.
 */

/** Por debajo de esto no se vuelve a capturar: el dato ya está fresco. */
const FRESH_SECONDS = 600;

/**
 * Cortafuegos contra la insistencia. Aunque la UI solo dispare cuando hay
 * datos rancios, una acción de servidor es una URL: sin este tope, recargar en
 * bucle martillearía la API de LaLiga.
 */
const MIN_SECONDS_BETWEEN = 60;

export type RefreshResult = {
  ok: boolean;
  /** Qué se hizo, para poder decirlo en pantalla sin inventar. */
  detail: string;
  /** Movimientos nuevos archivados, si los hubo. */
  newEvents: number;
};

/**
 * La ficha de un participante, a demanda.
 *
 * Es una lectura y no una mutación, pero va por Server Action y no por una ruta
 * de API porque `src/app/api/` está reservado en este repo a endpoints públicos
 * con token, y esto es privado. Traer las ocho fichas por adelantado en la
 * portada sería multiplicar su peso por algo que casi nunca se abre.
 */
export async function managerProfileAction(
  teamId: string,
): Promise<ManagerProfile | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  return getFantasyManagerProfile(teamId);
}

export async function refreshFantasyAction(options?: {
  /** `true` fuerza aunque el dato esté fresco: es el botón manual. */
  force?: boolean;
  /** `true` corre la captura completa. Se reserva para el botón. */
  full?: boolean;
}): Promise<RefreshResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, detail: "sin sesión", newEvents: 0 };

  const age = await secondsSinceLastSync();

  if (age != null && age < MIN_SECONDS_BETWEEN) {
    return { ok: true, detail: "capturado hace un momento", newEvents: 0 };
  }
  if (!options?.force && age != null && age < FRESH_SECONDS) {
    return { ok: true, detail: "el dato ya estaba fresco", newEvents: 0 };
  }

  const outcomes = options?.full ? await syncFantasy() : await syncFantasyLight();
  const failed = outcomes.filter((o) => !o.ok);
  const newEvents = outcomes.find((o) => o.kind === "activity")?.rows ?? 0;

  // Toda la sección comparte layout, así que se revalida el árbol entero: el
  // mercado, las cláusulas y la contabilidad leen de las mismas tablas.
  revalidatePath("/fantasy", "layout");

  return {
    ok: failed.length === 0,
    detail:
      failed.length === 0
        ? newEvents > 0
          ? `${newEvents} movimiento${newEvents === 1 ? "" : "s"} nuevo${newEvents === 1 ? "" : "s"}`
          : "sin novedades"
        : `falló en ${failed.map((f) => f.kind).join(", ")}`,
    newEvents,
  };
}
