"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, Dumbbell, Play } from "lucide-react";
import { LiveSession } from "@/components/gym/LiveSession";
import type { PlannedExercise } from "@/db/gym-queries";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { unlockAudio } from "@/lib/beep";
import * as store from "@/lib/gym-session-store";
import type { IsoDate } from "@/lib/metrics";
import { cn } from "@/rr-design/components/cn";

export type StartablePlan = {
  slug: string | null;
  routineId: number | null;
  name: string;
  notes: string | null;
  plan: PlannedExercise[];
};

/**
 * Decide qué se ve en `/gimnasio/sesion`: la sesión en curso o el selector para
 * empezar una.
 *
 * La decisión es necesariamente de cliente, porque la sesión en curso vive en
 * `localStorage` y el servidor no puede saber si existe. Los planes de todas las
 * rutinas llegan ya resueltos desde el servidor —con los pesos de la última vez y
 * los récords— para que empezar a entrenar no dependa de la red.
 */
export function SessionRoot({
  plans,
  catalog,
  today,
}: {
  plans: StartablePlan[];
  /** Todo el catálogo resuelto, para poder cambiar de ejercicio sin red. */
  catalog: PlannedExercise[];
  today: IsoDate;
}) {
  const session = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );

  if (session) return <LiveSession catalog={catalog} />;
  return <SessionStarter plans={plans} today={today} />;
}

function SessionStarter({ plans, today }: { plans: StartablePlan[]; today: IsoDate }) {
  async function start(entry: StartablePlan) {
    // El audio solo puede desbloquearse desde un gesto real. Éste es el gesto:
    // a partir de aquí los avisos de fin de descanso ya pueden sonar.
    await unlockAudio();
    store.startSession({
      date: today,
      name: entry.name,
      routineSlug: entry.slug,
      routineId: entry.routineId,
      plan: entry.plan,
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link
          href="/gimnasio"
          className="inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft className="size-3.5" />
          Gimnasio
        </Link>
        <h1 className="mt-4 font-display text-4xl sm:text-5xl">Empezar sesión</h1>
        <p className="mt-2 max-w-xl font-editorial text-muted-foreground">
          Elige la rutina de hoy. Los pesos vienen precargados de la última vez que
          hiciste cada ejercicio, así que no hay nada que recordar.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <Eyebrow>Rutinas</Eyebrow>
        {plans
          .filter((p) => p.slug !== null)
          .map((entry) => (
            <button
              key={entry.slug}
              type="button"
              onClick={() => void start(entry)}
              className={cn(
                "group flex items-center gap-4 rounded-lg border border-border bg-surface p-5 text-left outline-none",
                "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
                "hover:border-accent/50 focus-visible:ring-2 focus-visible:ring-accent",
              )}
            >
              <span className="tint-mod grid size-12 shrink-0 place-items-center rounded-md">
                <Dumbbell className="text-mod size-5" />
              </span>

              <span className="min-w-0 flex-1">
                <span className="block font-display text-2xl leading-none">{entry.name}</span>
                <span className="mt-1.5 block font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                  {entry.plan.length} ejercicios ·{" "}
                  {entry.plan.reduce((n, e) => n + e.targetSets, 0)} series
                </span>
                <span className="mt-2 block truncate font-editorial text-sm text-muted-foreground">
                  {entry.plan.map((e) => e.name).join(" · ")}
                </span>
              </span>

              <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100">
                <Play className="size-4 fill-current" />
              </span>
            </button>
          ))}
      </section>

      <section className="flex flex-col gap-3">
        <Eyebrow>Sin rutina</Eyebrow>
        <button
          type="button"
          onClick={() =>
            void start({
              slug: null,
              routineId: null,
              name: "Sesión libre",
              notes: null,
              plan: [],
            })
          }
          className="rounded-lg border border-dashed border-border bg-surface p-5 text-left outline-none transition-colors duration-150 hover:border-accent/50 focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="block font-display text-xl leading-none">Sesión libre</span>
          <span className="mt-2 block font-editorial text-sm text-muted-foreground">
            Sin plan: los ejercicios se van añadiendo sobre la marcha.
          </span>
        </button>
      </section>
    </div>
  );
}
