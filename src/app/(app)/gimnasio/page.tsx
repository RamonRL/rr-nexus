import type { Metadata } from "next";
import { moduleByHref } from "@/components/nav-config";
import { BoxscoreCard } from "@/components/patterns/BoxscoreCard";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { RoadmapEmptyState } from "@/components/patterns/RoadmapEmptyState";
import { StatNumber } from "@/components/patterns/StatNumber";
import { StatusPill } from "@/components/patterns/StatusPill";
import { getRecentWorkouts } from "@/db/queries";
import { daysBetween } from "@/lib/metrics";
import { today } from "@/lib/today";

const MODULE = moduleByHref("/gimnasio");

export const metadata: Metadata = {
  title: "Gimnasio",
  description: MODULE.blurb,
};

export default async function GimnasioPage() {
  const day = today();
  const workouts = await getRecentWorkouts(8);

  const last30 = workouts.filter((w) => daysBetween(day, w.date) <= 30);
  const totalVolume = workouts.reduce(
    (sum, w) =>
      sum + w.sets.reduce((s, set) => s + (set.reps ?? 0) * (set.weightKg ?? 0), 0),
    0,
  );

  return (
    <div className="flex flex-col gap-12">
      <ModuleHeader item={MODULE} />

      {workouts.length === 0 ? (
        <RoadmapEmptyState item={MODULE} planned={PLANNED} />
      ) : (
        <>
          <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
            <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
            <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
              <StatNumber
                value={last30.length}
                label="Sesiones · 30 días"
                sub={
                  last30.length >= 16
                    ? "Cuatro por semana, en objetivo"
                    : "Por debajo de cuatro por semana"
                }
                tone={last30.length >= 16 ? "success" : "accent"}
                glow
              />
              <StatNumber
                value={`${Math.round(totalVolume / 1000)}t`}
                label="Volumen registrado"
                sub="Series por repeticiones por peso"
              />
              <StatNumber
                value={daysBetween(day, workouts[0].date)}
                label="Días desde la última"
                sub={workouts[0].name}
              />
            </div>
          </section>

          <section className="flex flex-col gap-4">
            <Eyebrow>Últimas sesiones</Eyebrow>
            <div className="grid gap-4 lg:grid-cols-2">
              {workouts.map((workout) => (
                <BoxscoreCard
                  key={workout.id}
                  code={`${workout.date} · ${workout.name}`}
                  status={
                    workout.durationMin ? (
                      <StatusPill label={`${workout.durationMin} min`} tone="accent" />
                    ) : null
                  }
                  bodyClassName="p-0"
                >
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-dashed border-border/70 font-mono text-[0.52rem] uppercase tracking-[0.2em] text-muted-foreground">
                        <th className="px-4 py-2 text-left font-normal">Ejercicio</th>
                        <th className="w-14 px-2 py-2 text-right font-normal">Reps</th>
                        <th className="w-16 px-2 py-2 text-right font-normal">Kg</th>
                        <th className="w-14 px-4 py-2 text-right font-normal">RPE</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {workout.sets.map((set) => (
                        <tr key={set.id}>
                          <td className="truncate px-4 py-1.5 text-sm text-foreground/85">
                            {set.exercise}
                          </td>
                          <td className="tabular px-2 py-1.5 text-right font-mono text-xs text-muted-foreground">
                            {set.reps ?? "—"}
                          </td>
                          <td className="tabular px-2 py-1.5 text-right font-mono text-xs text-foreground">
                            {set.weightKg ? set.weightKg : "—"}
                          </td>
                          <td className="tabular px-4 py-1.5 text-right font-mono text-xs text-muted-foreground">
                            {set.rpe ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </BoxscoreCard>
              ))}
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
  "Registrar la sesión desde el móvil, en el gimnasio y entre series",
  "Rutinas guardadas que precarguen los ejercicios y el peso anterior",
  "Progresión de carga por ejercicio, con su gráfica",
  "Récords personales, y avisar cuando se bate uno",
  "Cronómetro de descanso",
  "Volumen semanal por grupo muscular",
];
