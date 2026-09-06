import { addDays, daysBetween, type IsoDate } from "./metrics";
import { includesLoose } from "./text";

/**
 * Lógica pura de Viajes.
 *
 * Sin reloj y sin base de datos: el «hoy» entra por parámetro. Lo que vive aquí
 * es el armado del itinerario, que es donde se cuelan los off-by-one de fechas y
 * el orden de las horas.
 */

export type TripKind =
  | "transporte"
  | "alojamiento"
  | "playa"
  | "restaurante"
  | "plan"
  | "sitio"
  | "nota";

export type TripItem = {
  id: number;
  kind: TripKind;
  title: string;
  area: string | null;
  notes: string | null;
  link: string | null;
  /** Dónde cae en el mapa. Nulas si el sitio no está situado. */
  lat: number | null;
  lon: number | null;
  date: IsoDate | null;
  startsAt: string | null;
  endsAt: string | null;
  booked: boolean;
  reference: string | null;
  price: number | null;
  done: boolean;
  position: number;
};

/** Un item sin fecha todavía es una idea, no un plan. */
export const isIdea = (item: TripItem) => item.date == null;

/* ── Los días del viaje ──────────────────────────────────────────────────── */

/**
 * Los días que hay que pintar en el itinerario.
 *
 * Son los del rango del viaje **más** cualquier día que ya tenga algo
 * programado. Esa unión no es un capricho: las fechas de un viaje se ajustan
 * tarde —cuando por fin sale el vuelo bueno— y un plan que cayera fuera del
 * rango desaparecería de la pantalla sin avisar. Aquí, como mucho, aparece un
 * día de más.
 */
export function tripDays(
  start: IsoDate | null,
  end: IsoDate | null,
  items: TripItem[],
): IsoDate[] {
  const days = new Set<IsoDate>();

  if (start && end && daysBetween(end, start) >= 0) {
    // Tope de cordura: un rango invertido o absurdo no puede colgar la página.
    const span = Math.min(daysBetween(end, start), 60);
    for (let i = 0; i <= span; i += 1) days.add(addDays(start, i));
  } else if (start) {
    days.add(start);
  }

  for (const item of items) if (item.date) days.add(item.date);

  return [...days].sort();
}

/** Las horas ordenan el día; lo que no tiene hora va al final, no al principio. */
export function byTime(a: TripItem, b: TripItem): number {
  if (a.startsAt && b.startsAt) return a.startsAt.localeCompare(b.startsAt) || a.position - b.position;
  if (a.startsAt) return -1;
  if (b.startsAt) return 1;
  return a.position - b.position;
}

export type TripDay = { date: IsoDate; items: TripItem[] };

/** El itinerario: un día por fila, con lo suyo ordenado por hora. */
export function itinerary(items: TripItem[], days: IsoDate[]): TripDay[] {
  return days.map((date) => ({
    date,
    items: items.filter((i) => i.date === date).sort(byTime),
  }));
}

/* ── Etiquetas de día ────────────────────────────────────────────────────── */

const DAY_LABEL = new Intl.DateTimeFormat("es-ES", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});

/**
 * «Hoy», «Mañana» o «sábado, 12 de septiembre».
 *
 * Se formatea en UTC a mediodía a propósito: la fecha ya es un día del
 * calendario, y construir un `Date` con hora local lo movería un día para quien
 * esté en un huso al oeste.
 */
export function dayLabel(date: IsoDate, today: IsoDate): string {
  if (date === today) return "Hoy";
  if (date === addDays(today, 1)) return "Mañana";
  if (date === addDays(today, -1)) return "Ayer";
  return DAY_LABEL.format(new Date(`${date}T12:00:00Z`));
}

/** Qué número de día del viaje es, para el «día 3 de 7». */
export function dayNumber(date: IsoDate, days: IsoDate[]): number {
  return days.indexOf(date) + 1;
}

/* ── Lo siguiente que toca ───────────────────────────────────────────────── */

export type NextUp = { item: TripItem; date: IsoDate; when: string } | null;

/**
 * Lo primero que queda por delante, para la cabecera.
 *
 * Compara por `fecha + hora` en texto, que con `YYYY-MM-DD` y `HH:MM` ordena
 * igual que el tiempo y no obliga a construir fechas. Lo ya marcado como hecho
 * no cuenta, y lo que no tiene hora se considera del final de su día: un plan
 * sin hora no debería adelantar al ferry de las nueve.
 */
export function nextUp(items: TripItem[], now: { date: IsoDate; time: string }): NextUp {
  const key = (date: string, time: string | null) => `${date} ${time ?? "99:99"}`;
  const from = key(now.date, now.time);

  const upcoming = items
    .filter((i) => i.date != null && !i.done && key(i.date, i.startsAt) >= from)
    .sort((a, b) => key(a.date!, a.startsAt).localeCompare(key(b.date!, b.startsAt)));

  const first = upcoming[0];
  return first ? { item: first, date: first.date!, when: first.startsAt ?? "" } : null;
}

/* ── Resumen ─────────────────────────────────────────────────────────────── */

export type TripSummary = {
  planned: number;
  ideas: number;
  booked: number;
  done: number;
  days: number;
};

export function summarize(items: TripItem[], days: IsoDate[]): TripSummary {
  return {
    planned: items.filter((i) => !isIdea(i)).length,
    ideas: items.filter(isIdea).length,
    booked: items.filter((i) => i.booked).length,
    done: items.filter((i) => i.done).length,
    days: days.length,
  };
}

/** Busca por título, zona o notas, sin acentos. */
export function matchesTripItem(item: TripItem, query: string): boolean {
  if (query.trim() === "") return true;
  return (
    includesLoose(item.title, query) ||
    includesLoose(item.area ?? "", query) ||
    includesLoose(item.notes ?? "", query)
  );
}
