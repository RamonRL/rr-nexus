import type { ModuleStatus } from "@/components/nav-config";

/**
 * Devuelve el `style` que activa el hue de un módulo en un subárbol. A partir de
 * ahí, los hijos usan `.text-mod`, `.bg-mod`, `.border-mod`, `.tint-mod` y
 * `.shadow-mod` (definidas en app/nexus.css).
 *
 * El cast es necesario porque `CSSProperties` no admite propiedades
 * personalizadas. Es la forma canónica de pasar una variable CSS desde React.
 */
export function modStyle(colorVar: string): React.CSSProperties {
  return { "--mod": `var(${colorVar})` } as React.CSSProperties;
}

/** Cómo se pinta cada estado del roadmap. */
export const statusMeta: Record<
  ModuleStatus,
  { label: string; tone: "success" | "highlight" | "muted" }
> = {
  activo: { label: "Activo", tone: "success" },
  "en-curso": { label: "En curso", tone: "highlight" },
  planificado: { label: "Planificado", tone: "muted" },
};
