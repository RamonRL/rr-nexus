import type { NavItem } from "@/components/nav-config";
import { modStyle } from "@/components/patterns/module";
import { cn } from "@/rr-design/components/cn";

/**
 * El estado "todavía no construido" de un módulo. No es un rectángulo vacío con
 * "Coming soon": lleva textura, el hue del módulo y una lista real de lo que va a
 * hacer, porque esa lista es lo que convierte una pantalla vacía en una promesa
 * concreta (y en la especificación de la siguiente sesión de trabajo).
 */
export function RoadmapEmptyState({
  item,
  planned,
  className,
}: {
  item: NavItem;
  /** Qué va a tener este módulo. Frases concretas, no categorías vagas. */
  planned: string[];
  className?: string;
}) {
  const Icon = item.icon;

  return (
    <section
      style={modStyle(item.colorVar)}
      className={cn(
        "relative overflow-hidden rounded-lg border border-dashed border-border bg-surface",
        className,
      )}
    >
      <div className="dot-grid mask-fade-b pointer-events-none absolute inset-0 opacity-40" />
      <div className="halftone pointer-events-none absolute inset-0 opacity-[0.03]" />

      <div className="relative grid gap-8 p-8 sm:p-10 lg:grid-cols-[auto_1fr] lg:gap-12">
        <div className="tint-mod grid size-14 shrink-0 place-items-center rounded-md">
          <Icon className="text-mod size-6" />
        </div>

        <div className="min-w-0">
          <h2 className="font-display text-2xl">Pendiente de construir</h2>
          <p className="mt-2 max-w-xl font-editorial text-sm text-muted-foreground">
            El módulo existe en el esqueleto y ya tiene su sitio en el sistema.
            Lo que va dentro, cuando le toque:
          </p>

          <ul className="mt-6 grid gap-x-10 gap-y-3 sm:grid-cols-2">
            {planned.map((line) => (
              <li key={line} className="flex items-start gap-3">
                <span
                  aria-hidden
                  className="bg-mod mt-[0.55rem] h-px w-3 shrink-0"
                />
                <span className="font-editorial text-sm leading-snug text-foreground/85">
                  {line}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
