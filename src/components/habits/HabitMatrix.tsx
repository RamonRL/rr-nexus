import type { HabitWithHistory } from "@/db/queries";
import { type IsoDate, lastNDays } from "@/lib/metrics";
import { cn } from "@/rr-design/components/cn";

/**
 * La matriz de cumplimiento: una fila por hábito, una columna por día.
 *
 * Se ha elegido matriz y no un heatmap por hábito porque lo interesante de mirar
 * no es un hábito suelto, son las **columnas**: los días en que se cayó todo a la
 * vez (un viaje, una semana mala) se ven de un golpe, y eso es información que
 * seis gráficos separados esconden. Es la hoja de estadísticas de la doctrina
 * aplicada a los hábitos.
 *
 * En móvil scrollea en horizontal; la barra solo se ve en escritorio
 * (`.scroll-x-only-on-pc`).
 */
export function HabitMatrix({
  habits,
  today,
  days = 56,
}: {
  habits: HabitWithHistory[];
  today: IsoDate;
  days?: number;
}) {
  const dates = lastNDays(today, days);
  const doneSets = habits.map((h) => new Set(h.doneDates));

  // Marcas de mes: se etiqueta la primera columna de cada mes.
  const monthMarks = dates.map((date, i) => {
    const isFirstOfMonth = i === 0 || date.slice(5, 7) !== dates[i - 1].slice(5, 7);
    return isFirstOfMonth ? MONTHS[Number(date.slice(5, 7)) - 1] : null;
  });

  return (
    <div className="scroll-x-only-on-pc overflow-x-auto">
      <div className="min-w-max">
        {/* Cabecera de meses */}
        <div className="flex items-end gap-[3px] pb-1.5 pl-[9.5rem]">
          {monthMarks.map((mark, i) => (
            <span
              key={dates[i]}
              className="relative w-2.5 shrink-0 font-mono text-[0.5rem] uppercase tracking-[0.18em] text-muted-foreground/70"
            >
              {mark ? <span className="absolute left-0 whitespace-nowrap">{mark}</span> : null}
            </span>
          ))}
        </div>

        <div className="flex flex-col gap-[3px]">
          {habits.map((habit, row) => (
            <div key={habit.id} className="flex items-center gap-[3px]">
              <span className="w-[9.5rem] shrink-0 truncate pr-3 font-mono text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                {habit.name}
              </span>
              {dates.map((date) => {
                const done = doneSets[row].has(date);
                const isToday = date === today;
                return (
                  <span
                    key={date}
                    title={`${habit.name} · ${date}${done ? " · cumplido" : ""}`}
                    className={cn(
                      "size-2.5 shrink-0 rounded-[2px] border",
                      done
                        ? "border-accent/60 bg-accent/80"
                        : "border-border bg-surface-2",
                      // Hoy se marca con un contorno, no con color: si no,
                      // parecería cumplido antes de marcarlo.
                      isToday && !done && "border-accent-2 border-dashed",
                      isToday && done && "ring-1 ring-accent-2",
                    )}
                  />
                );
              })}
            </div>
          ))}
        </div>

        {/* Leyenda */}
        <div className="flex items-center gap-4 pl-[9.5rem] pt-3 font-mono text-[0.5rem] uppercase tracking-[0.2em] text-muted-foreground/70">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[2px] border border-accent/60 bg-accent/80" />
            cumplido
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[2px] border border-border bg-surface-2" />
            sin marcar
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[2px] border border-dashed border-accent-2" />
            hoy
          </span>
        </div>
      </div>
    </div>
  );
}

const MONTHS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];
