"use client";

import { useEffect, useRef } from "react";
import type { IsoDate } from "@/lib/metrics";
import { cn } from "@/rr-design/components/cn";

export type WeekVolume = { weekStart: IsoDate; volume: number; sessions: number };

/**
 * Volumen semanal a lo largo del año, deslizable.
 *
 * **Forma:** barras verticales sobre un eje de tiempo. Es magnitud por periodo, y
 * la barra es la única que deja comparar alturas de un vistazo sin tener que leer
 * los números.
 *
 * Arranca **desplazado al final**, mostrando las cuatro últimas semanas y la
 * actual, que es lo que se quiere saber al abrir. El resto del año está a un
 * gesto de distancia hacia la izquierda, en vez de comprimido hasta ser ilegible.
 *
 * Un solo tono, con la semana en curso marcada por contorno y no por color: la
 * semana a medias no es "otra serie", es la misma serie sin terminar.
 */
export function WeeklyVolume({
  weeks,
  className,
}: {
  weeks: WeekVolume[];
  className?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);

  // Al montar, al final: las semanas recientes son las que importan.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [weeks.length]);

  if (weeks.length === 0) {
    return (
      <p className={cn("font-editorial text-sm text-muted-foreground", className)}>
        Todavía no hay sesiones registradas.
      </p>
    );
  }

  const max = Math.max(...weeks.map((w) => w.volume), 1);
  const withVolume = weeks.filter((w) => w.volume > 0);
  const average =
    withVolume.length > 0
      ? withVolume.reduce((s, w) => s + w.volume, 0) / withVolume.length
      : 0;

  return (
    <div className={cn("flex min-h-0 flex-col gap-3", className)}>
      <div
        ref={scroller}
        className="scroll-x-only-on-pc min-h-0 flex-1 overflow-x-auto overflow-y-hidden"
      >
        <div className="relative flex h-full min-w-max items-end gap-1.5 pr-1">
          {/* Media, como referencia. En tinta neutra: es una anotación, no una
              serie de datos. */}
          {average > 0 ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border-strong"
              style={{ bottom: `calc(1.75rem + ${(average / max) * 100}% * 0.82)` }}
            />
          ) : null}

          {weeks.map((week, i) => {
            const pct = (week.volume / max) * 100;
            const isCurrent = i === weeks.length - 1;
            const label = `${Number(week.weekStart.slice(8))}/${Number(week.weekStart.slice(5, 7))}`;

            return (
              <div key={week.weekStart} className="flex h-full w-7 shrink-0 flex-col items-center">
                <div className="flex min-h-0 w-full flex-1 items-end">
                  <div
                    title={`Semana del ${week.weekStart} · ${Math.round(week.volume).toLocaleString("es-ES")} kg · ${week.sessions} ${week.sessions === 1 ? "sesión" : "sesiones"}`}
                    style={{ height: `${Math.max(pct, week.volume > 0 ? 3 : 0)}%` }}
                    className={cn(
                      "w-full rounded-t-[3px]",
                      week.volume === 0
                        ? "h-px bg-surface-3"
                        : isCurrent
                          ? "border border-b-0 border-accent bg-accent/25"
                          : "bg-accent",
                    )}
                  />
                </div>
                <span className="tabular mt-1.5 h-6 whitespace-nowrap font-mono text-[0.45rem] uppercase tracking-[0.06em] text-muted-foreground/60">
                  {i % 2 === 0 || isCurrent ? label : ""}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <p className="shrink-0 font-mono text-[0.5rem] uppercase tracking-[0.18em] text-muted-foreground/60">
        {weeks.length} semanas · barra hueca = semana en curso
        {average > 0
          ? ` · media ${Math.round(average).toLocaleString("es-ES")} kg`
          : ""}
      </p>
    </div>
  );
}
