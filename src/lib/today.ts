import type { IsoDate } from "./metrics";

/**
 * El día de hoy según el reloj de Madrid.
 *
 * Esto no es una preocupación teórica: `new Date().toISOString()` devuelve la
 * fecha en UTC, así que entre medianoche y las 02:00 de verano en España daría el
 * día *anterior*. En un registro de hábitos eso significa marcar la casilla de
 * ayer, romper la racha sin motivo y no entender por qué.
 *
 * Se arma con `formatToParts` en lugar de confiar en el formato de un locale,
 * porque el resultado tiene que ser exactamente `YYYY-MM-DD` siempre.
 *
 * Vive aparte de `metrics.ts` a propósito: metrics es puro y no lee el reloj.
 */
const TIME_ZONE = "Europe/Madrid";

const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function today(now: Date = new Date()): IsoDate {
  const parts = formatter.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

const LONG_DATE = new Intl.DateTimeFormat("es-ES", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
});

/** "miércoles, 29 de julio" — para la cabecera del panel. */
export function longDate(now: Date = new Date()): string {
  return LONG_DATE.format(now);
}

/**
 * El instante actual en epoch de segundos.
 *
 * Igual que `daysUntil`, vive aquí para que las páginas no lean el reloj dentro
 * del render: se calcula una vez en el servidor y se pasa hacia abajo, así todo
 * lo que se pinta en una misma pantalla cuenta desde el mismo instante.
 */
export function nowSeconds(now: Date = new Date()): number {
  return Math.floor(now.getTime() / 1000);
}

/**
 * Días naturales que faltan hasta una fecha; negativo si ya pasó.
 *
 * Vive aquí y no en el componente que la usa porque leer el reloj es impuro, y
 * las reglas de React lo prohíben dentro de un render — con razón: un valor que
 * cambia solo hace que dos renders del mismo estado no coincidan.
 */
export function daysUntil(target: Date | string, now: Date = new Date()): number {
  const when = typeof target === "string" ? new Date(target) : target;
  return Math.ceil((when.getTime() - now.getTime()) / 86_400_000);
}
