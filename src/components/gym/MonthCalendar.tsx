"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, type IsoDate, weekStart } from "@/lib/metrics";
import { cn } from "@/rr-design/components/cn";

/**
 * Calendario mensual de asistencia: cuadrícula cuadrada, un mes a la vista y
 * flechas para moverse.
 *
 * Sustituye a la rejilla anual de 53 columnas. Aquella cabía entera pero cada
 * día era un cuadro de 10 px: servía para ver la silueta del año y no para
 * responder "¿qué hice el martes pasado?". Con un mes por pantalla los días son
 * legibles y se puede tocar cada uno.
 *
 * La intensidad sigue siendo una escala secuencial de un solo tono sobre los
 * cuartiles de tonelaje — ni un color por rutina, que sería un arcoíris.
 */
export function MonthCalendar({
  volumeByDate,
  sessionsByDate,
  today,
}: {
  volumeByDate: [IsoDate, number][];
  /** Fecha → id y nombre de la sesión, para enlazar y para el tooltip. */
  sessionsByDate: [IsoDate, { id: number; name: string }][];
  today: IsoDate;
}) {
  const volumes = new Map(volumeByDate);
  const sessions = new Map(sessionsByDate);

  // El mes que se muestra, como `YYYY-MM`. Arranca en el de hoy.
  const [month, setMonth] = useState(() => today.slice(0, 7));

  const values = [...volumes.values()].filter((v) => v > 0).sort((a, b) => a - b);
  const cut = (q: number) =>
    values.length === 0 ? 0 : values[Math.min(values.length - 1, Math.floor(values.length * q))];
  const cuts = [cut(0.25), cut(0.5), cut(0.75)];

  const [year, mon] = month.split("-").map(Number);
  const firstOfMonth = `${month}-01`;
  const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();

  // La rejilla empieza el lunes de la semana del día 1, para que las columnas
  // sean días de la semana de verdad.
  const gridStart = weekStart(firstOfMonth);
  const lastOfMonth = `${month}-${String(daysInMonth).padStart(2, "0")}`;
  const gridEnd = addDays(weekStart(lastOfMonth), 6);
  const totalDays =
    Math.round(
      (Date.parse(`${gridEnd}T00:00:00Z`) - Date.parse(`${gridStart}T00:00:00Z`)) / 86400000,
    ) + 1;

  const cells = Array.from({ length: totalDays }, (_, i) => addDays(gridStart, i));

  const monthSessions = [...sessions.keys()].filter((d) => d.startsWith(month)).length;
  const monthVolume = [...volumes.entries()]
    .filter(([d]) => d.startsWith(month))
    .reduce((sum, [, v]) => sum + v, 0);

  const shift = (delta: number) => {
    const next = new Date(Date.UTC(year, mon - 1 + delta, 1));
    setMonth(`${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => shift(-1)}
          aria-label="Mes anterior"
          className="no-touch-delay grid size-9 shrink-0 place-items-center rounded-md border border-border text-muted-foreground outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ChevronLeft className="size-4" />
        </button>

        <span className="min-w-0 text-center">
          <span className="block font-display text-xl leading-none">
            {MONTHS[mon - 1]} {year}
          </span>
          <span className="tabular mt-1 block font-mono text-[0.52rem] uppercase tracking-[0.2em] text-muted-foreground">
            {monthSessions === 0
              ? "sin sesiones"
              : `${monthSessions} ${monthSessions === 1 ? "sesión" : "sesiones"} · ${Math.round(monthVolume).toLocaleString("es-ES")} kg`}
          </span>
        </span>

        <button
          type="button"
          onClick={() => shift(1)}
          disabled={month >= today.slice(0, 7)}
          aria-label="Mes siguiente"
          className="no-touch-delay grid size-9 shrink-0 place-items-center rounded-md border border-border text-muted-foreground outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-30"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {WEEKDAYS.map((d) => (
          <span
            key={d}
            className="pb-1 text-center font-mono text-[0.5rem] uppercase tracking-[0.18em] text-muted-foreground/60"
          >
            {d}
          </span>
        ))}

        {cells.map((date) => {
          const inMonth = date.startsWith(month);
          const future = date > today;
          const volume = volumes.get(date) ?? 0;
          const session = sessions.get(date);
          const level = volume > 0 ? levelFor(volume, cuts) : 0;

          const content = (
            <>
              <span
                className={cn(
                  "tabular text-[0.7rem] leading-none",
                  level > 0
                    ? "font-semibold text-accent-foreground"
                    : inMonth
                      ? "text-muted-foreground"
                      : "text-muted-foreground/30",
                )}
              >
                {Number(date.slice(8))}
              </span>
              {session ? (
                <span
                  className={cn(
                    "mt-0.5 block max-w-full truncate font-mono text-[0.42rem] uppercase tracking-[0.06em]",
                    level > 0 ? "text-accent-foreground/80" : "text-muted-foreground",
                  )}
                >
                  {session.name}
                </span>
              ) : null}
            </>
          );

          const base = cn(
            // aspect-square: la cuadrícula es cuadrada, como pediste.
            "relative flex aspect-square flex-col items-center justify-center rounded-md border p-1 text-center",
            level === 0 && "border-border bg-surface-2",
            level > 0 && "border-transparent",
            !inMonth && "opacity-35",
            future && "opacity-25",
            date === today && "ring-1 ring-accent-2",
          );
          const style = level > 0 ? { backgroundColor: fillFor(level) } : undefined;
          const title = session
            ? `${date} · ${session.name} · ${Math.round(volume).toLocaleString("es-ES")} kg`
            : `${date} · sin sesión`;

          return session ? (
            <a
              key={date}
              href={`/gimnasio/sesion/${session.id}`}
              title={title}
              style={style}
              className={cn(
                base,
                "no-touch-delay outline-none transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:scale-[1.04] focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none motion-reduce:hover:scale-100",
              )}
            >
              {content}
            </a>
          ) : (
            <span key={date} title={title} style={style} className={base}>
              {content}
            </span>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5 font-mono text-[0.5rem] uppercase tracking-[0.18em] text-muted-foreground/70">
        menos
        <span className="flex gap-1">
          <span className="size-3 rounded-[3px] border border-border bg-surface-2" />
          {[1, 2, 3, 4].map((level) => (
            <span
              key={level}
              style={{ backgroundColor: fillFor(level) }}
              className="size-3 rounded-[3px]"
            />
          ))}
        </span>
        más
      </div>
    </div>
  );
}

function levelFor(volume: number, cuts: number[]): number {
  if (volume <= 0) return 0;
  if (volume <= cuts[0]) return 1;
  if (volume <= cuts[1]) return 2;
  if (volume <= cuts[2]) return 3;
  return 4;
}

/** Escala secuencial de un solo tono, mezclando el accent con la superficie. */
function fillFor(level: number): string {
  const strength = [0, 32, 52, 74, 100][level] ?? 0;
  return `color-mix(in oklch, var(--color-accent) ${strength}%, var(--color-surface-2))`;
}

const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
const WEEKDAYS = ["L", "M", "X", "J", "V", "S", "D"];
