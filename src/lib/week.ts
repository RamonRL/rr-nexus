import type { IsoDate } from "./metrics";

/**
 * La semana tipo: la plantilla fija sobre la que se ordena todo lo demás.
 *
 * Es código y no una tabla porque no cambia de una semana a otra, y el día que
 * cambie se edita aquí. De ella salen el horario del panel y, más adelante, el
 * tipo de día que decide cuántos hidratos lleva cada comida.
 *
 * El gimnasio va a las 6:45 y no a las 7:15: una hora de sesión, ducha y
 * quince minutos de coche es lo que permite llegar a la oficina a las 8:30.
 */

export type BlockKind = "gimnasio" | "futbol" | "partido" | "trabajo" | "musica" | "piano";

export type Block = {
  kind: BlockKind;
  label: string;
  /** `HH:MM`. */
  start: string;
  /** Sin fin cuando no hay hora de cierre fija. */
  end?: string;
  note?: string;
  /** Slug de la rutina de gimnasio que toca ese día. */
  routine?: string;
};

export const DAY_NAMES = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
] as const;

const WORK: Block = { kind: "trabajo", label: "Trabajo", start: "09:00", end: "17:00" };

/** Índice 0 = lunes. */
export const WEEK: Block[][] = [
  [
    { kind: "gimnasio", label: "Torso A", start: "06:45", end: "07:45", routine: "torso-a" },
    WORK,
    { kind: "musica", label: "Combo de música", start: "20:00" },
  ],
  [
    { kind: "gimnasio", label: "Pierna", start: "06:45", end: "07:45", routine: "pierna-futbol" },
    WORK,
    { kind: "futbol", label: "Entreno", start: "20:00", end: "21:15" },
  ],
  [
    { kind: "gimnasio", label: "Torso B", start: "06:45", end: "07:45", routine: "torso-b" },
    WORK,
    { kind: "piano", label: "Piano", start: "16:00" },
  ],
  [
    {
      kind: "gimnasio",
      label: "Core y brazos",
      start: "06:45",
      end: "07:30",
      routine: "core-brazos",
      note: "Opcional",
    },
    WORK,
    { kind: "futbol", label: "Entreno", start: "21:15", end: "22:30" },
  ],
  [WORK, { kind: "futbol", label: "Entreno", start: "20:00", end: "21:15" }],
  [],
  [
    {
      kind: "partido",
      label: "Partido",
      start: "12:00",
      end: "13:30",
      note: "A veces el sábado a las 18:00",
    },
  ],
];

export type DayType = "partido" | "doble" | "futbol" | "gimnasio" | "descanso";

export const DAY_TYPE_LABEL: Record<DayType, string> = {
  partido: "Partido",
  doble: "Gimnasio + fútbol",
  futbol: "Fútbol",
  gimnasio: "Gimnasio",
  descanso: "Descanso",
};

/** El tipo de día por la carga física que lleva, que es lo que mueve la comida. */
export function dayType(blocks: Block[]): DayType {
  const has = (kind: BlockKind) => blocks.some((b) => b.kind === kind);
  if (has("partido")) return "partido";
  if (has("gimnasio") && has("futbol")) return "doble";
  if (has("futbol")) return "futbol";
  if (has("gimnasio")) return "gimnasio";
  return "descanso";
}

/** Día de la semana de una fecha, con el lunes en 0. */
export function weekdayIndex(date: IsoDate): number {
  // A mediodía UTC para que ningún huso mueva la fecha de día.
  return (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
}
