import type { Metadata } from "next";
import { ArrowUpRight, SquareTerminal } from "lucide-react";
import { moduleByHref } from "@/components/nav-config";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { modStyle } from "@/components/patterns/module";
import { RoadmapEmptyState } from "@/components/patterns/RoadmapEmptyState";
import { externalLinks } from "@/lib/bridges/links";

const MODULE = moduleByHref("/trabajo");

export const metadata: Metadata = {
  title: "Trabajo",
  description: MODULE.blurb,
};

export default function TrabajoPage() {
  const href = externalLinks()["rr-coworker"];
  const isLocalhost = href?.includes("localhost") ?? false;

  return (
    <div className="flex flex-col gap-12">
      <ModuleHeader item={MODULE} />

      {/* Aquí no hay puente que arreglar: rr-coworker no está desplegado. Se dice
          tal cual, en vez de fingir un estado de error. */}
      <section
        style={modStyle(MODULE.colorVar)}
        className="relative overflow-hidden rounded-lg border border-dashed border-border bg-surface"
      >
        <div className="dot-grid mask-fade-b pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative grid gap-8 p-8 sm:p-10 lg:grid-cols-[auto_1fr] lg:gap-12">
          <div className="tint-mod grid size-14 shrink-0 place-items-center rounded-md">
            <SquareTerminal className="text-mod size-6" />
          </div>

          <div className="min-w-0">
            <h2 className="font-display text-2xl">Solo en local</h2>
            <p className="mt-2 max-w-xl font-editorial text-sm text-muted-foreground">
              <strong className="font-semibold text-foreground">rr-coworker</strong> no
              está desplegado en ningún sitio: corre en{" "}
              {isLocalhost ? "localhost" : "la máquina de trabajo"} y su base de
              datos es un fichero local. Mientras siga así no hay puente de datos
              posible — desde aquí solo hay enlace, y solo funciona si el servidor
              de desarrollo está levantado.
            </p>

            {href ? (
              <a
                href={href}
                target="_blank"
                rel="noreferrer noopener"
                className="mt-7 inline-flex items-center gap-2 rounded-md border border-border px-3.5 py-2 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-foreground outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-accent/60 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
              >
                Abrir rr-coworker
                <ArrowUpRight className="size-3.5" />
              </a>
            ) : (
              <p className="mt-6 font-mono text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                Sin RR_COWORKER_URL configurada
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <Eyebrow>Cómo se resuelve</Eyebrow>
        <RoadmapEmptyState
          item={MODULE}
          planned={[
            "Desplegar rr-coworker con su base en Turso, como el resto",
            "Añadirle un /api/public con bearer token, igual que rr-academy",
            "Traer aquí los tickets abiertos y los bloqueos activos",
            "Enganchar el plan de carrera con el módulo de Formación",
            "O, si acaba teniendo sentido, absorberlo entero dentro de Nexus",
          ]}
        />
      </section>
    </div>
  );
}
