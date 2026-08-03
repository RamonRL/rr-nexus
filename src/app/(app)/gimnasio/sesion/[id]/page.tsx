import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { DeleteWorkout } from "@/components/gym/DeleteWorkout";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { StatNumber } from "@/components/patterns/StatNumber";
import { StatusPill } from "@/components/patterns/StatusPill";
import { getWorkout } from "@/db/gym-queries";
import { formatDuration, formatMinutes, volumeByMuscle } from "@/lib/gym";
import { cn } from "@/rr-design/components/cn";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const workout = await getWorkout(Number(id));
  return {
    title: workout ? `${workout.name} · ${workout.date}` : "Sesión",
  };
}

export default async function SesionDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) notFound();

  const workout = await getWorkout(numericId);
  if (!workout) notFound();

  // Las series se agrupan por ejercicio conservando el orden en que se hicieron.
  const groups: { exercise: string; slug: string | null; sets: typeof workout.sets }[] = [];
  for (const set of workout.sets) {
    const last = groups.at(-1);
    if (last && last.exercise === set.exercise) last.sets.push(set);
    else groups.push({ exercise: set.exercise, slug: set.slug, sets: [set] });
  }

  const muscles = volumeByMuscle(workout.sets);

  return (
    <div className="flex flex-col gap-10">
      <div>
        <Link
          href="/gimnasio"
          className="inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft className="size-3.5" />
          Gimnasio
        </Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl sm:text-5xl">{workout.name}</h1>
            <p className="mt-2 font-mono text-[0.58rem] uppercase tracking-[0.24em] text-muted-foreground">
              {workout.date}
              {workout.startedAt ? ` · ${formatClock(workout.startedAt)}` : ""}
            </p>
          </div>
          {workout.status !== "terminada" ? (
            <StatusPill
              label={workout.status === "en-curso" ? "En curso" : "Descartada"}
              tone={workout.status === "en-curso" ? "accent" : "muted"}
              live={workout.status === "en-curso"}
            />
          ) : null}
        </div>
      </div>

      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
        <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
        <div className="flex flex-wrap items-end gap-x-12 gap-y-8">
          <StatNumber
            value={`${Math.round(workout.volume / 1000).toLocaleString("es-ES")} t`}
            label="Volumen"
            sub="Series por reps por peso"
            tone="accent"
            glow
          />
          <StatNumber value={workout.workingSets} label="Series efectivas" />
          {workout.durationMin ? (
            <StatNumber
              value={formatMinutes(workout.durationMin * 60)}
              label="Duración"
              sub={
                workout.workingSets > 0
                  ? `${Math.round((workout.durationMin * 60) / workout.workingSets)} s por serie`
                  : undefined
              }
            />
          ) : null}
        </div>

        {muscles.length > 0 ? (
          <p className="mt-6 flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-5 font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground">
            {muscles.map((m) => (
              <span key={m.muscleGroup}>
                {m.muscleGroup}{" "}
                <span className="tabular text-foreground/70">
                  {Math.round(m.volume / 1000).toLocaleString("es-ES")} t
                </span>
              </span>
            ))}
          </p>
        ) : null}
      </section>

      {workout.notes ? (
        <section className="rounded-lg border border-dashed border-border bg-surface p-5">
          <Eyebrow tone="accent">Nota</Eyebrow>
          <p className="mt-2 font-editorial text-sm text-muted-foreground">{workout.notes}</p>
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <Eyebrow>Ejercicios · {groups.length}</Eyebrow>
        <div className="flex flex-col gap-3">
          {groups.map((group) => (
            <div
              key={`${group.exercise}-${group.sets[0].setIndex}`}
              className="overflow-hidden rounded-lg border border-border bg-surface"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-2 px-4 py-2">
                {group.slug ? (
                  <Link
                    href={`/gimnasio/ejercicios/${group.slug}`}
                    className="truncate font-mono text-[0.62rem] uppercase tracking-[0.22em] text-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {group.exercise}
                  </Link>
                ) : (
                  <span className="truncate font-mono text-[0.62rem] uppercase tracking-[0.22em] text-muted-foreground">
                    {group.exercise}
                  </span>
                )}
                <span className="shrink-0 font-mono text-[0.55rem] uppercase tracking-[0.16em] text-muted-foreground">
                  {group.sets.filter((s) => s.kind !== "calentamiento").length} series
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 p-3">
                {group.sets.map((s) => (
                  <span
                    key={s.id}
                    title={s.kind + (s.loadSeconds ? ` · ${formatDuration(s.loadSeconds)} bajo carga` : "")}
                    className={cn(
                      "tabular rounded border px-2.5 py-1.5 font-mono text-[0.65rem]",
                      s.kind === "calentamiento"
                        ? "border-dashed border-border text-muted-foreground/60"
                        : "border-border bg-surface-2 text-foreground",
                    )}
                  >
                    {s.reps ?? "—"} ×{" "}
                    {s.isBodyweight && (s.weightKg ?? 0) === 0
                      ? "corporal"
                      : `${String(Number((s.weightKg ?? 0).toFixed(2))).replace(".", ",")} kg`}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Borrar va al final y sin adornos: es para cuando registraste una sesión
          sin querer, no algo que se haga a menudo. */}
      <section className="flex flex-col gap-3 border-t border-border pt-6">
        <Eyebrow rule={false}>Borrar</Eyebrow>
        <p className="max-w-xl font-editorial text-sm text-muted-foreground">
          Si esta sesión se registró por error, bórrala. Desaparecerán sus series,
          su entrada en el panel y dejará de contar para el volumen y los récords.
        </p>
        <DeleteWorkout workoutId={workout.id} setCount={workout.sets.length} />
      </section>
    </div>
  );
}

function formatClock(epochSeconds: number): string {
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(epochSeconds * 1000));
}
