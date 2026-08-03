import { addDays, type IsoDate, weekStart } from "@/lib/metrics";
import { cn } from "@/rr-design/components/cn";

/**
 * Calendario de asistencia del último año: una columna por semana, una fila por
 * día, y la intensidad del cuadro según el tonelaje de esa sesión.
 *
 * **Forma:** magnitud sobre una rejilla de tiempo. Es la única que deja ver a la
 * vez la constancia (¿hay huecos?) y la carga (¿fueron sesiones de verdad?), que
 * es lo que se quiere saber de un año de entrenamiento.
 *
 * **Color:** una sola escala secuencial del accent, de claro a oscuro. Ni un tono
 * por rutina ni por grupo muscular: sería un arcoíris, que es el anti-patrón
 * número uno tanto de la doctrina de rr-design como de cualquier guía de
 * visualización seria. Los cortes son cuartiles del tonelaje de los días con
 * sesión, así que la escala se adapta a lo que de verdad se entrena.
 *
 * Sigue el precedente de `HabitMatrix`: rejilla de divs, sin librería de
 * gráficas, y `title` en cada celda como capa de detalle.
 */
export function AnnualCalendar({
  volumeByDate,
  today,
  weeks = 53,
}: {
  /** Pares [fecha, tonelaje]. Los días sin sesión simplemente no están. */
  volumeByDate: [IsoDate, number][];
  today: IsoDate;
  weeks?: number;
}) {
  const volumes = new Map(volumeByDate);

  // Cuartiles sobre los días con sesión: la escala se ajusta a la carga real.
  const values = [...volumes.values()].filter((v) => v > 0).sort((a, b) => a - b);
  const cut = (q: number) =>
    values.length === 0 ? 0 : values[Math.min(values.length - 1, Math.floor(values.length * q))];
  const cuts = [cut(0.25), cut(0.5), cut(0.75)];

  const firstMonday = addDays(weekStart(today), -(weeks - 1) * 7);

  const columns: IsoDate[][] = Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(firstMonday, w * 7 + d)),
  );

  const totalSessions = values.length;

  return (
    <div className="flex flex-col gap-3">
      <div className="scroll-x-only-on-pc overflow-x-auto">
        <div className="min-w-max">
          {/* Meses: se etiqueta la primera semana de cada mes. */}
          <div className="flex gap-[3px] pb-1.5 pl-8">
            {columns.map((week, i) => {
              const isNewMonth =
                i === 0 || week[0].slice(5, 7) !== columns[i - 1][0].slice(5, 7);
              return (
                <span
                  key={week[0]}
                  className="relative w-2.5 shrink-0 font-mono text-[0.5rem] uppercase tracking-[0.16em] text-muted-foreground/70"
                >
                  {isNewMonth ? (
                    <span className="absolute left-0 whitespace-nowrap">
                      {MONTHS[Number(week[0].slice(5, 7)) - 1]}
                    </span>
                  ) : null}
                </span>
              );
            })}
          </div>

          <div className="flex gap-[3px]">
            {/* Días de la semana: solo tres, para no saturar el margen. */}
            <div className="flex w-8 shrink-0 flex-col gap-[3px] pr-2">
              {WEEKDAYS.map((label, i) => (
                <span
                  key={i}
                  className="flex h-2.5 items-center justify-end font-mono text-[0.5rem] uppercase tracking-[0.1em] text-muted-foreground/60"
                >
                  {label}
                </span>
              ))}
            </div>

            {columns.map((week) => (
              <div key={week[0]} className="flex shrink-0 flex-col gap-[3px]">
                {week.map((date) => {
                  const future = date > today;
                  const volume = volumes.get(date) ?? 0;
                  const level = future ? -1 : levelFor(volume, cuts);
                  return (
                    <span
                      key={date}
                      title={
                        future
                          ? undefined
                          : volume > 0
                            ? `${date} · ${Math.round(volume).toLocaleString("es-ES")} kg`
                            : `${date} · sin sesión`
                      }
                      style={level > 0 ? { backgroundColor: fillFor(level) } : undefined}
                      className={cn(
                        "size-2.5 shrink-0 rounded-[2px] border",
                        level === -1 && "border-transparent",
                        level === 0 && "border-border bg-surface-2",
                        level > 0 && "border-transparent",
                        date === today && "ring-1 ring-accent-2",
                      )}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Leyenda. Una sola serie, así que no hace falta caja de leyenda: basta
          con explicar la escala. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pl-8 font-mono text-[0.5rem] uppercase tracking-[0.18em] text-muted-foreground/70">
        <span className="tabular">{totalSessions} sesiones en el año</span>
        <span className="flex items-center gap-1.5">
          menos
          <span className="flex gap-[3px]">
            <span className="size-2.5 rounded-[2px] border border-border bg-surface-2" />
            {[1, 2, 3, 4].map((level) => (
              <span
                key={level}
                style={{ backgroundColor: fillFor(level) }}
                className="size-2.5 rounded-[2px]"
              />
            ))}
          </span>
          más
        </span>
      </div>
    </div>
  );
}

/** 0 = sin sesión; 1–4 = cuartiles de tonelaje. */
function levelFor(volume: number, cuts: number[]): number {
  if (volume <= 0) return 0;
  if (volume <= cuts[0]) return 1;
  if (volume <= cuts[1]) return 2;
  if (volume <= cuts[2]) return 3;
  return 4;
}

/**
 * Escala secuencial de un solo tono, construida mezclando el accent con la
 * superficie. Se hace con `color-mix` sobre los tokens para no escribir ni un
 * hexadecimal — la regla dura del repo.
 */
function fillFor(level: number): string {
  const strength = [0, 28, 48, 72, 100][level] ?? 0;
  return `color-mix(in oklch, var(--color-accent) ${strength}%, var(--color-surface-2))`;
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const WEEKDAYS = ["L", "", "X", "", "V", "", "D"];
