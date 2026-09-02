import "server-only";
import { and, desc, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { activityLog, journalEntries } from "@/db/schema";
import { type JournalLike, resurfaced, type Resurfaced } from "@/lib/journal";
import type { IsoDate } from "@/lib/metrics";

/**
 * Lecturas del Diario.
 *
 * Misma ley que el resto del repo: **nada de aquí lanza**. Un diario vacío es un
 * estado legítimo, no un fallo, y una base mal configurada no puede tumbar la
 * página.
 */
async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.warn(`[diario] ${label} falló, se devuelve el estado vacío:`, err);
    return fallback;
  }
}

export type JournalEntry = typeof journalEntries.$inferSelect;

/**
 * Todas las entradas, de la más reciente a la más antigua.
 *
 * Sin paginar en el servidor a propósito: un diario personal son unos cientos de
 * filas, y traerlas de una vez es lo que permite buscar y filtrar en el cliente
 * sin un viaje por tecla. El listado corta en pantalla, no en la consulta.
 *
 * ponytail: escaneo lineal en memoria; si algún día son miles, FTS5.
 */
export async function getJournal(): Promise<JournalEntry[]> {
  return safe(
    "getJournal",
    () =>
      db
        .select()
        .from(journalEntries)
        .orderBy(desc(journalEntries.date), desc(journalEntries.id)),
    [],
  );
}

/** Las entradas de un día concreto, en el orden en que se escribieron. */
export async function getJournalDay(date: IsoDate): Promise<JournalEntry[]> {
  return safe(
    "getJournalDay",
    () =>
      db
        .select()
        .from(journalEntries)
        .where(sql`${journalEntries.date} = ${date}`)
        .orderBy(journalEntries.createdAt, journalEntries.id),
    [],
  );
}

/**
 * Qué más pasó en el nexus un día, del registro transversal.
 *
 * Es lo que ninguna app de notas puede hacer: el gimnasio, los hábitos y la liga
 * escriben en la misma tabla, así que la entrada de hoy se puede leer dentro de
 * un año con el contexto de lo que estaba pasando ese día.
 *
 * Se excluye el propio Diario: sus apuntes son las entradas que ya se están
 * pintando al lado, y repetirlas sería decir lo mismo dos veces.
 */
export async function getDayContext(
  fromSec: number,
  toSec: number,
): Promise<{ module: string; kind: string; summary: string; at: number }[]> {
  return safe(
    "getDayContext",
    () =>
      db
        .select({
          module: activityLog.module,
          kind: activityLog.kind,
          summary: activityLog.summary,
          at: activityLog.at,
        })
        .from(activityLog)
        .where(
          and(
            gte(activityLog.at, fromSec),
            lte(activityLog.at, toSec),
            sql`${activityLog.module} <> '/diario'`,
          ),
        )
        .orderBy(desc(activityLog.at)),
    [],
  );
}

/** El reencuentro: lo escrito hace un mes y hace un año. */
export async function getResurfaced(today: IsoDate): Promise<Resurfaced[]> {
  const entries = await getJournal();
  return resurfaced(entries as unknown as JournalLike[], today);
}

/**
 * Cuándo se cerró cada decisión, para poder medir cuánto se tarda en revisar.
 *
 * Sale del propio registro transversal —el apunte del cierre— en vez de una
 * columna más: la fecha ya está guardada ahí y una segunda copia sería una
 * segunda cosa que puede quedar desincronizada.
 */
export async function getClosedOn(): Promise<Map<number, IsoDate>> {
  return safe(
    "getClosedOn",
    async () => {
      const rows = await db
        .select({ refId: activityLog.refId, at: activityLog.at })
        .from(activityLog)
        .where(
          and(sql`${activityLog.module} = '/diario'`, sql`${activityLog.kind} = 'cierre'`),
        )
        .orderBy(activityLog.at);

      const out = new Map<number, IsoDate>();
      for (const r of rows) {
        if (!r.refId) continue;
        out.set(Number(r.refId), new Date(r.at * 1000).toISOString().slice(0, 10));
      }
      return out;
    },
    new Map<number, IsoDate>(),
  );
}
