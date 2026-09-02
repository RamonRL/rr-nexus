/**
 * Lógica pura del Diario.
 *
 * Lo mismo que en el resto del sistema: nada de red, nada de base de datos y
 * ningún `Date.now()` escondido — el «hoy» entra por parámetro. Aquí solo está
 * lo que **no** existía ya: la racha de días escritos es `computeStreak` de
 * `metrics.ts`, y la aritmética de fechas también sale de allí.
 */

import { addDays, daysBetween, type IsoDate } from "./metrics";
import { includesLoose } from "./text";

export type JournalKind = "aprendizaje" | "error" | "decision" | "nota";
export type Verdict = "acertada" | "fallida" | "sin-datos";

/** Lo mínimo que necesita la lógica pura. La fila de la base cumple de sobra. */
export type JournalLike = {
  id: number;
  date: IsoDate;
  kind: JournalKind;
  title: string;
  body: string | null;
  reviewAt: number | null;
  verdict: Verdict | null;
};

/* ── Reencuentro ─────────────────────────────────────────────────────────── */

/** Días de margen a cada lado del aniversario. */
const WINDOW = 3;

export type Resurfaced = { label: string; entry: JournalLike; daysOff: number };

/**
 * Lo que escribiste hace un mes y hace un año.
 *
 * Es la mitad que hace que escribir merezca la pena: un diario que nadie relee
 * es una base de datos de solo escritura.
 *
 * La ventana de ±3 días no es pereza, es lo que evita que la sección aparezca
 * vacía casi siempre. Nadie escribe exactamente el día 18 de cada mes, y un
 * hueco vacío por un día de diferencia enseña a ignorar la sección. Entre varias
 * candidatas gana la más cercana al aniversario, y a igualdad, la más reciente.
 */
export function resurfaced(entries: JournalLike[], today: IsoDate): Resurfaced[] {
  const anniversaries: { label: string; date: IsoDate }[] = [
    { label: "Hace un mes", date: addDays(today, -30) },
    { label: "Hace un año", date: addDays(today, -365) },
  ];

  const out: Resurfaced[] = [];
  for (const { label, date } of anniversaries) {
    let best: Resurfaced | null = null;
    for (const entry of entries) {
      const daysOff = Math.abs(daysBetween(entry.date, date));
      if (daysOff > WINDOW) continue;
      if (
        best == null ||
        daysOff < best.daysOff ||
        (daysOff === best.daysOff && entry.date > best.entry.date)
      ) {
        best = { label, entry, daysOff };
      }
    }
    if (best) out.push(best);
  }
  return out;
}

/* ── Decisiones ──────────────────────────────────────────────────────────── */

export type DecisionState = "cerrada" | "vencida" | "vence-hoy" | "abierta";

/**
 * En qué punto está una decisión.
 *
 * Una decisión sin fecha de revisión es una nota con otro nombre, así que se
 * trata como abierta y no aparece en la cola: la cola es para lo que hay que
 * mirar, no para todo lo que se decidió alguna vez.
 */
export function decisionState(
  entry: Pick<JournalLike, "kind" | "reviewAt" | "verdict">,
  nowSec: number,
  dayEndSec: number,
): DecisionState {
  if (entry.verdict != null) return "cerrada";
  if (entry.kind !== "decision" || entry.reviewAt == null) return "abierta";
  if (entry.reviewAt < nowSec) return "vencida";
  // `dayEndSec` es el final del día de hoy en hora local: lo calcula quien llama,
  // porque aquí no se lee el reloj ni se sabe de husos.
  if (entry.reviewAt <= dayEndSec) return "vence-hoy";
  return "abierta";
}

export type DecisionScore = {
  closed: number;
  right: number;
  /** Porcentaje de acierto sobre las cerradas con veredicto claro. */
  accuracyPct: number;
  /** Días medios entre escribir la decisión y cerrarla. */
  avgDaysToClose: number;
  pending: number;
  overdue: number;
};

/**
 * El marcador de calibración.
 *
 * `sin-datos` cuenta como cerrada pero no entra en el acierto: no saber cómo
 * salió algo no es ni acertar ni fallar, y meterlo en el porcentaje sería
 * castigar la honestidad de haberlo admitido.
 */
export function decisionScore(
  entries: JournalLike[],
  closedOn: Map<number, IsoDate>,
  nowSec: number,
  dayEndSec: number,
): DecisionScore {
  const decisions = entries.filter((e) => e.kind === "decision");
  const closed = decisions.filter((e) => e.verdict != null);
  const judged = closed.filter((e) => e.verdict !== "sin-datos");
  const right = judged.filter((e) => e.verdict === "acertada").length;

  // `daysBetween(a, b)` es a − b, así que el cierre va primero: al revés salían
  // todos los plazos en negativo y la media a cero.
  const spans = closed.flatMap((e) => {
    const end = closedOn.get(e.id);
    return end ? [Math.max(0, daysBetween(end, e.date))] : [];
  });

  const states = decisions.map((e) => decisionState(e, nowSec, dayEndSec));

  return {
    closed: closed.length,
    right,
    accuracyPct: judged.length === 0 ? 0 : Math.round((right / judged.length) * 100),
    avgDaysToClose:
      spans.length === 0 ? 0 : Math.round(spans.reduce((a, b) => a + b, 0) / spans.length),
    pending: states.filter((s) => s === "abierta" || s === "vence-hoy").length,
    overdue: states.filter((s) => s === "vencida").length,
  };
}

/* ── Búsqueda ────────────────────────────────────────────────────────────── */

/** Si la entrada casa con lo tecleado, por título o por cuerpo. */
export function matches(entry: Pick<JournalLike, "title" | "body">, query: string): boolean {
  if (query.trim() === "") return true;
  return includesLoose(entry.title, query) || includesLoose(entry.body ?? "", query);
}

/* ── La pregunta del día ─────────────────────────────────────────────────── */

/**
 * Un diario en blanco es una pregunta sin hacer. Estas son las preguntas.
 *
 * Rotan por día del año y no al azar: si cambiaran en cada render, la página
 * parpadearía entre servidor y cliente, y además la pregunta del día es algo que
 * uno puede ir rumiando durante la mañana.
 */
export const PROMPTS = [
  "¿Qué has aprendido hoy que no sabías ayer?",
  "¿Qué decisión has tomado y qué esperas que pase?",
  "¿Qué ha salido mal, y qué harías distinto?",
  "¿Qué te ha costado más de lo que esperabas?",
  "¿Qué has dejado sin hacer, y por qué?",
  "¿Qué te ha sorprendido?",
  "¿A quién le debes una respuesta?",
  "¿Qué estabas evitando?",
  "¿Qué ha ido mejor de lo que temías?",
  "¿Qué repetirías tal cual mañana?",
];

export function promptOfDay(today: IsoDate): string {
  // Día del año a partir de la fecha, sin construir un Date con hora local.
  const [y, m, d] = today.split("-").map(Number);
  const dayOfYear = Math.round(
    (Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86_400_000,
  );
  return PROMPTS[dayOfYear % PROMPTS.length];
}
