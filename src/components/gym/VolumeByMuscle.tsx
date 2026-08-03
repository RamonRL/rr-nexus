import { cn } from "@/rr-design/components/cn";

export type MuscleRow = { muscleGroup: string; volume: number; sets: number };

/**
 * Volumen de la semana por grupo muscular, con la media de las cuatro semanas
 * anteriores como referencia.
 *
 * **Forma:** barras horizontales. Las categorías tienen nombres largos y son
 * hasta once, así que en vertical las etiquetas se girarían y dejarían de leerse.
 *
 * **Una sola escala.** La referencia se dibuja como una marca sobre la misma
 * barra, no como un segundo eje: dos escalas distintas en el mismo gráfico es el
 * error clásico que hace que dos series parezcan comparables cuando no lo son.
 *
 * **Un solo tono.** Ni un color por músculo: serían once colores para una
 * variable que ya está etiquetada, y un arcoíris delata la plantilla.
 */
export function VolumeByMuscle({
  current,
  previous,
  className,
}: {
  current: MuscleRow[];
  /** Media semanal de las cuatro semanas anteriores. */
  previous: MuscleRow[];
  className?: string;
}) {
  if (current.length === 0 && previous.length === 0) {
    return (
      <p className={cn("font-editorial text-sm text-muted-foreground", className)}>
        Todavía no hay series registradas esta semana ni en el mes anterior.
      </p>
    );
  }

  const prevByGroup = new Map(previous.map((p) => [p.muscleGroup, p]));
  // Se muestran también los músculos que se entrenaron antes y esta semana no:
  // el hueco es justo lo que hay que ver.
  const groups = [...new Set([...current.map((c) => c.muscleGroup), ...prevByGroup.keys()])];

  const rows = groups
    .map((group) => {
      const now = current.find((c) => c.muscleGroup === group);
      const before = prevByGroup.get(group);
      return {
        group,
        volume: now?.volume ?? 0,
        sets: now?.sets ?? 0,
        reference: before?.volume ?? 0,
      };
    })
    .sort((a, b) => b.volume - a.volume || b.reference - a.reference);

  const max = Math.max(...rows.map((r) => Math.max(r.volume, r.reference)), 1);

  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      {rows.map((row) => {
        const pct = (row.volume / max) * 100;
        const refPct = (row.reference / max) * 100;
        const delta = row.reference > 0 ? (row.volume - row.reference) / row.reference : null;

        return (
          <div key={row.group} className="grid grid-cols-[6rem_1fr_auto] items-center gap-3">
            <span className="truncate font-mono text-[0.58rem] uppercase tracking-[0.16em] text-muted-foreground">
              {row.group}
            </span>

            <div className="relative h-4">
              {/* Carril */}
              <div className="absolute inset-y-0 left-0 w-full rounded-sm bg-surface-2" />

              {/* Barra de la semana. Extremo redondeado y anclado a la base. */}
              <div
                className="absolute inset-y-0 left-0 rounded-sm bg-accent"
                style={{ width: `${Math.max(pct, row.volume > 0 ? 1.5 : 0)}%` }}
                title={`${row.group}: ${Math.round(row.volume).toLocaleString("es-ES")} kg en ${row.sets} series`}
              />

              {/* Referencia: una marca fina, en tinta neutra, no en el color de la
                  serie — el color identifica el dato, no la anotación. */}
              {row.reference > 0 ? (
                <div
                  className="absolute inset-y-[-2px] w-0.5 rounded-full bg-border-strong"
                  style={{ left: `calc(${refPct}% - 1px)` }}
                  title={`Media de las 4 semanas anteriores: ${Math.round(row.reference).toLocaleString("es-ES")} kg`}
                />
              ) : null}
            </div>

            <span className="tabular w-24 text-right font-mono text-[0.62rem] text-muted-foreground">
              {row.volume > 0 ? `${Math.round(row.volume / 1000).toLocaleString("es-ES")} t` : "—"}
              {delta != null && Math.abs(delta) >= 0.1 ? (
                <span className={cn("ml-1.5", delta > 0 ? "text-success" : "text-warning")}>
                  {delta > 0 ? "+" : ""}
                  {Math.round(delta * 100)}%
                </span>
              ) : null}
            </span>
          </div>
        );
      })}

      <p className="mt-1 pl-[7rem] font-mono text-[0.5rem] uppercase tracking-[0.18em] text-muted-foreground/60">
        Barra: esta semana · marca: media de las 4 anteriores
      </p>
    </div>
  );
}
