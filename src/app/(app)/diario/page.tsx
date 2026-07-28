import type { Metadata } from "next";
import { moduleByHref } from "@/components/nav-config";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { RoadmapEmptyState } from "@/components/patterns/RoadmapEmptyState";
import { getJournalEntries } from "@/db/queries";

const MODULE = moduleByHref("/diario");

export const metadata: Metadata = {
  title: "Diario",
  description: MODULE.blurb,
};

/** Cada tipo de entrada tiene su tono: el color aquí es información, no adorno. */
const KIND_META: Record<string, { label: string; className: string }> = {
  aprendizaje: { label: "Aprendizaje", className: "text-accent-2" },
  error: { label: "Error", className: "text-danger" },
  decision: { label: "Decisión", className: "text-highlight" },
  nota: { label: "Nota", className: "text-muted-foreground" },
};

export default async function DiarioPage() {
  const entries = await getJournalEntries();

  return (
    <div className="flex flex-col gap-12">
      <ModuleHeader item={MODULE} />

      {entries.length === 0 ? (
        <RoadmapEmptyState item={MODULE} planned={PLANNED} />
      ) : (
        <>
          {/* Lista editorial con borde izquierdo, no tarjetas: es texto para leer. */}
          <section className="flex flex-col gap-4">
            <Eyebrow>Entradas · {entries.length}</Eyebrow>
            <div className="flex flex-col gap-8 border-l border-border pl-6 sm:pl-8">
              {entries.map((entry) => {
                const kind = KIND_META[entry.kind] ?? KIND_META.nota;
                return (
                  <article key={entry.id} className="relative">
                    <span
                      aria-hidden
                      className="absolute -left-6 top-2 h-px w-3 bg-border sm:-left-8 sm:w-5"
                    />
                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                      <span className="tabular font-mono text-[0.58rem] uppercase tracking-[0.2em] text-muted-foreground/70">
                        {entry.date}
                      </span>
                      <span
                        className={`font-mono text-[0.58rem] uppercase tracking-[0.2em] ${kind.className}`}
                      >
                        {kind.label}
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-2xl leading-tight">
                      {entry.title}
                    </h2>
                    {entry.body ? (
                      <p className="mt-2.5 max-w-2xl font-editorial text-sm text-muted-foreground">
                        {entry.body}
                      </p>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col gap-4">
            <Eyebrow>Lo que falta</Eyebrow>
            <RoadmapEmptyState item={MODULE} planned={PLANNED} />
          </section>
        </>
      )}
    </div>
  );
}

const PLANNED = [
  "Escribir desde la página, con markdown",
  "Filtrar por tipo: solo decisiones, solo errores",
  "Buscar en el texto de todas las entradas",
  "Recordatorio de relectura a los seis meses",
  "Enlazar una entrada con el módulo del que habla",
];
