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

const OFFSET = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  timeZoneName: "longOffset",
});

/**
 * El instante en que empieza un día natural de Madrid, en epoch de segundos.
 *
 * Hace falta para poder cortar el libro mayor por días: "el saldo con el que
 * amaneció el 10 de agosto" son los eventos con `at` anterior a este corte. Sin
 * el huso, un `${date}T00:00:00Z` metería en el día siguiente los movimientos de
 * las dos últimas horas de la noche.
 *
 * El desplazamiento se lee del propio huso en vez de darlo por supuesto, porque
 * España cambia de +01:00 a +02:00 dos veces al año. Se consulta a medianoche
 * UTC del día pedido: el único caso en que eso no coincide con el huso vigente a
 * medianoche local es el domingo del cambio de hora, y el salto es de una hora
 * en plena madrugada, donde el juego nunca mueve dinero.
 */
export function dayStartSeconds(date: IsoDate): number {
  const utcMidnight = new Date(`${date}T00:00:00Z`);
  const name =
    OFFSET.formatToParts(utcMidnight).find((p) => p.type === "timeZoneName")?.value ?? "GMT+00:00";
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  const minutes = match
    ? (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3]))
    : 0;
  return Math.floor(utcMidnight.getTime() / 1000) - minutes * 60;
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

const CLOCK = new Intl.DateTimeFormat("es-ES", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** La hora actual de Madrid como "HH:MM", para saber qué queda por delante hoy. */
export function nowTime(now: Date = new Date()): string {
  return CLOCK.format(now);
}
