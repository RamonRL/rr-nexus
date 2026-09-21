import { cn } from "@/rr-design/components/cn";

/**
 * Barras horizontales de una sola magnitud (secuencial, un solo tono: el
 * accent, nunca el hue del módulo — esa regla es de `02-color.md`). Sirve
 * tanto para la vacancia de vivienda como para la carga fiscal por cantón:
 * un valor por fila, etiqueta directa, sin leyenda porque hay una sola serie.
 *
 * Estático y sin hover a propósito: cada valor ya lleva su etiqueta visible,
 * así que no hay nada que un tooltip revele que el texto no diga ya — esto es
 * un documento de referencia para leer, no un dashboard para explorar.
 */
export function RatioBars({
  items,
  max,
  unit = "",
  threshold,
  className,
}: {
  items: { label: string; value: number; display: string; highlight?: boolean }[];
  max: number;
  unit?: string;
  threshold?: { value: number; label: string };
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      {items.map((item) => {
        const pct = Math.min(100, (item.value / max) * 100);
        return (
          <div key={item.label} className="grid grid-cols-[7rem_1fr_auto] items-center gap-3">
            <span className="truncate font-mono text-[0.62rem] uppercase tracking-[0.1em] text-muted-foreground">
              {item.label}
            </span>
            <div className="relative h-2 overflow-hidden rounded-full bg-surface-3">
              <div
                className={cn(
                  "h-full rounded-full",
                  item.highlight ? "bg-accent glow-accent" : "bg-accent/70",
                )}
                style={{ width: `${pct}%` }}
              />
              {threshold ? (
                <span
                  aria-hidden
                  className="absolute top-0 h-full w-px bg-foreground/30"
                  style={{ left: `${Math.min(100, (threshold.value / max) * 100)}%` }}
                />
              ) : null}
            </div>
            <span className="tabular font-mono text-xs text-foreground">
              {item.display}
              {unit}
            </span>
          </div>
        );
      })}
      {threshold ? (
        <p className="mt-1 pl-[7.75rem] font-mono text-[0.58rem] uppercase tracking-[0.1em] text-muted-foreground/70">
          │ {threshold.label}
        </p>
      ) : null}
    </div>
  );
}
