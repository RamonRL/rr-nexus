import type { Metadata } from "next";
import { moduleByHref } from "@/components/nav-config";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { RoadmapEmptyState } from "@/components/patterns/RoadmapEmptyState";
import { StatusPill } from "@/components/patterns/StatusPill";
import { getGoals } from "@/db/queries";
import { deriveGoalProgress } from "@/lib/metrics";
import { cn } from "@/rr-design/components/cn";

const MODULE = moduleByHref("/objetivos");

export const metadata: Metadata = {
  title: "Objetivos",
  description: MODULE.blurb,
};

export default async function ObjetivosPage() {
  const goals = await getGoals();

  // Agrupadas por periodo: un trimestre es la unidad en la que se piensa.
  const byPeriod = new Map<string, typeof goals>();
  for (const goal of goals) {
    const list = byPeriod.get(goal.period);
    if (list) list.push(goal);
    else byPeriod.set(goal.period, [goal]);
  }

  return (
    <div className="flex flex-col gap-12">
      <ModuleHeader item={MODULE} />

      {goals.length === 0 ? (
        <RoadmapEmptyState item={MODULE} planned={PLANNED} />
      ) : (
        <>
          {[...byPeriod.entries()].map(([period, periodGoals]) => (
            <section key={period} className="flex flex-col gap-4">
              <Eyebrow>{period}</Eyebrow>
              <div className="flex flex-col gap-3">
                {periodGoals.map((goal) => {
                  // El punto de partida no se guarda todavía: se usa 0 como
                  // origen, que es correcto para metas ascendentes.
                  const progress = deriveGoalProgress(goal.current, goal.target);
                  return (
                    <article
                      key={goal.id}
                      className="grid gap-4 rounded-lg border border-border bg-surface p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-8"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <h2 className="font-display text-xl leading-tight">
                            {goal.title}
                          </h2>
                          {progress.complete ? (
                            <StatusPill label="Lograda" tone="success" />
                          ) : (
                            <StatusPill label="Activa" tone="accent" />
                          )}
                        </div>
                        <p className="mt-1.5 font-mono text-[0.58rem] uppercase tracking-[0.2em] text-muted-foreground/70">
                          {goal.metric}
                          {goal.module ? ` · ${goal.module.replace("/", "")}` : ""}
                        </p>
                        <div className="mt-3.5 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-surface-3">
                          <div
                            className={cn(
                              "h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none",
                              progress.complete ? "bg-success" : "bg-accent",
                            )}
                            style={{ width: `${progress.pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex shrink-0 items-end gap-2 sm:flex-col sm:items-end sm:gap-0">
                        <span
                          className={cn(
                            "tabular font-display text-4xl leading-none",
                            progress.complete ? "text-success" : "text-foreground",
                          )}
                        >
                          {formatNumber(goal.current)}
                        </span>
                        <span className="font-mono text-[0.58rem] uppercase tracking-[0.2em] text-muted-foreground">
                          de {formatNumber(goal.target)}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}

          <section className="flex flex-col gap-4">
            <Eyebrow>Lo que falta</Eyebrow>
            <RoadmapEmptyState item={MODULE} planned={PLANNED} />
          </section>
        </>
      )}
    </div>
  );
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

const PLANNED = [
  "Crear y cerrar metas desde la página",
  "Guardar el punto de partida, para que las metas descendentes midan bien",
  "Actualizar el avance automáticamente desde el módulo de origen",
  "Revisión de fin de trimestre: qué se logró y qué no, y por qué",
  "Histórico de trimestres anteriores",
];
