import type { Metadata } from "next";
import { HabitMatrix } from "@/components/habits/HabitMatrix";
import { HabitToggleList } from "@/components/habits/HabitToggleList";
import { moduleByHref } from "@/components/nav-config";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { ProgressMeter } from "@/components/patterns/ProgressMeter";
import { RoadmapEmptyState } from "@/components/patterns/RoadmapEmptyState";
import { StatNumber } from "@/components/patterns/StatNumber";
import { getHabits } from "@/db/queries";
import { today } from "@/lib/today";
import { cn } from "@/rr-design/components/cn";

const MODULE = moduleByHref("/habitos");

export const metadata: Metadata = {
  title: "Hábitos",
  description: MODULE.blurb,
};

export default async function HabitosPage() {
  const day = today();
  const habits = await getHabits(day);

  const doneToday = habits.filter((h) => h.doneToday).length;
  const bestStreak = habits.reduce((max, h) => Math.max(max, h.streak), 0);
  const weekDone = habits.reduce((sum, h) => sum + h.adherence.done, 0);
  const weekTarget = habits.reduce((sum, h) => sum + h.adherence.target, 0);

  return (
    <div className="flex flex-col gap-12">
      <ModuleHeader item={MODULE} />

      {habits.length === 0 ? (
        <RoadmapEmptyState
          item={MODULE}
          planned={[
            "Crear y archivar hábitos desde la propia página",
            "Objetivo semanal por hábito, no solo diario",
            "Recordatorio a la hora que toque",
          ]}
        />
      ) : (
        <>
          {/* Tres cifras, no tres tarjetas: van sobre una banda con textura y a
              tamaños distintos, para que la racha domine. */}
          <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
            <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
            <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
              <StatNumber
                value={`${doneToday}/${habits.length}`}
                label="Cumplidos hoy"
                sub={
                  doneToday === habits.length
                    ? "Día completo"
                    : `Faltan ${habits.length - doneToday}`
                }
                tone={doneToday === habits.length ? "success" : "foreground"}
              />
              <StatNumber
                value={bestStreak}
                label="Racha viva más larga"
                sub={bestStreak === 1 ? "1 día" : `${bestStreak} días`}
                tone="accent"
                glow={bestStreak >= 7}
              />
              <div className="min-w-[12rem] flex-1">
                <ProgressMeter done={weekDone} total={weekTarget} />
                <p className="mt-2 font-editorial text-xs text-muted-foreground">
                  Cumplimiento de esta semana, sumando los objetivos de los seis
                  hábitos.
                </p>
              </div>
            </div>
          </section>

          <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
            <section className="flex flex-col gap-4">
              <Eyebrow>Marcar hoy</Eyebrow>
              <div className="rounded-lg border border-border bg-surface p-2">
                <HabitToggleList
                  habits={habits.map((h) => ({
                    id: h.id,
                    name: h.name,
                    doneToday: h.doneToday,
                    streak: h.streak,
                  }))}
                  date={day}
                />
              </div>
            </section>

            <section className="flex flex-col gap-4">
              <Eyebrow>Detalle por hábito</Eyebrow>
              <div className="overflow-hidden rounded-lg border border-border bg-surface">
                <div className="grid grid-cols-[1fr_auto_auto_auto] gap-3 border-b border-border bg-surface-2 px-4 py-2 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                  <span>Hábito</span>
                  <span className="w-12 text-right">Semana</span>
                  <span className="w-12 text-right">Racha</span>
                  <span className="w-12 text-right">Mejor</span>
                </div>
                <div className="divide-y divide-border/60">
                  {habits.map((h) => (
                    <div
                      key={h.id}
                      className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-3 px-4 py-2.5"
                    >
                      <span className="min-w-0 truncate text-sm text-foreground">
                        {h.name}
                      </span>
                      <span
                        className={cn(
                          "tabular w-12 text-right font-mono text-xs",
                          h.adherence.done >= h.adherence.target
                            ? "text-success"
                            : "text-muted-foreground",
                        )}
                      >
                        {h.adherence.done}/{h.adherence.target}
                      </span>
                      <span
                        className={cn(
                          "tabular w-12 text-right font-mono text-xs",
                          h.streak >= 7 ? "text-highlight" : "text-muted-foreground",
                        )}
                      >
                        {h.streak}
                      </span>
                      <span className="tabular w-12 text-right font-mono text-xs text-muted-foreground/60">
                        {h.best}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <section className="flex flex-col gap-4">
            <Eyebrow>Ocho semanas</Eyebrow>
            <p className="max-w-2xl font-editorial text-sm text-muted-foreground">
              Lo que hay que mirar aquí son las <strong className="font-semibold text-foreground">columnas</strong>:
              los días en los que se cayó todo a la vez. Un hábito flojo se
              arregla solo; una semana entera en blanco tenía una causa.
            </p>
            <div className="rounded-lg border border-border bg-surface p-4 sm:p-5">
              <HabitMatrix habits={habits} today={day} />
            </div>
          </section>

          <section className="flex flex-col gap-4">
            <Eyebrow>Lo que falta</Eyebrow>
            <RoadmapEmptyState
              item={MODULE}
              planned={[
                "Crear, renombrar y archivar hábitos sin tocar el seed",
                "Notas por día, para explicar un fallo cuando merece la pena",
                "Recordatorio a la hora que toque",
                "Vista de un solo hábito con su histórico completo",
              ]}
            />
          </section>
        </>
      )}
    </div>
  );
}
