import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trophy } from "lucide-react";
import { ProgressionChart } from "@/components/gym/ProgressionChart";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { StatNumber } from "@/components/patterns/StatNumber";
import { getExerciseHistory } from "@/db/gym-queries";
import { e1rmSeries, sessionVolume } from "@/lib/gym";
import { cn } from "@/rr-design/components/cn";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const history = await getExerciseHistory(slug);
  return {
    title: history?.exercise.name ?? "Ejercicio",
    description: history
      ? `Progresión de carga en ${history.exercise.name}.`
      : undefined,
  };
}

export default async function EjercicioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const history = await getExerciseHistory(slug);
  if (!history) notFound();

  const { exercise, records, sessions } = history;
  const series = e1rmSeries(history.sets);
  const totalVolume = sessionVolume(history.sets);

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
        <h1 className="mt-4 font-display text-4xl sm:text-5xl">{exercise.name}</h1>
        <p className="mt-2 font-mono text-[0.58rem] uppercase tracking-[0.24em] text-muted-foreground">
          {exercise.muscleGroup} · {exercise.pattern.replace("-", " ")} ·{" "}
          {exercise.equipment.replace("-", " ")}
        </p>

        {/* La nota de puesta a punto. Se edita durante la sesión, que es cuando
            se descubre que el banco iba en el 4 y no en el 3. */}
        {exercise.notes ? (
          <p className="mt-4 max-w-xl border-l-2 border-border pl-4 font-editorial text-sm text-muted-foreground">
            {exercise.notes}
          </p>
        ) : null}
      </div>

      {sessions.length === 0 ? (
        <p className="font-editorial text-muted-foreground">
          Todavía no has registrado ninguna serie de este ejercicio.
        </p>
      ) : (
        <>
          <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
            <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
            <div className="flex flex-wrap items-end gap-x-12 gap-y-8">
              <StatNumber
                value={Math.round(records.bestE1rm?.value ?? 0)}
                label="1RM estimado"
                sub={records.bestE1rm ? `el ${records.bestE1rm.date}` : undefined}
                tone="accent"
                glow
              />
              <StatNumber
                value={formatKg(records.bestWeight?.weightKg)}
                label="Peso máximo"
                sub={
                  records.bestWeight
                    ? `${records.bestWeight.reps} reps · ${records.bestWeight.date}`
                    : undefined
                }
              />
              <StatNumber
                value={sessions.length}
                label="Sesiones"
                sub={`${Math.round(totalVolume / 1000).toLocaleString("es-ES")} t movidas`}
              />
            </div>
          </section>

          {series.length >= 2 ? (
            <section className="flex flex-col gap-4">
              <Eyebrow>Progresión</Eyebrow>
              <div className="rounded-lg border border-border bg-surface p-4 sm:p-6">
                <ProgressionChart points={series} />
              </div>
            </section>
          ) : null}

          <section className="flex flex-col gap-4">
            <Eyebrow>Histórico · {sessions.length} sesiones</Eyebrow>
            <div className="overflow-hidden rounded-lg border border-border bg-surface">
              <div className="divide-y divide-border/60">
                {sessions.map((session) => {
                  const isRecord =
                    records.bestE1rm?.date === session.date ||
                    records.bestWeight?.date === session.date;
                  return (
                    <div
                      key={session.date}
                      className="grid gap-2 px-4 py-3 sm:grid-cols-[7rem_1fr] sm:gap-4"
                    >
                      <span className="flex items-center gap-2">
                        <span className="tabular font-mono text-[0.62rem] text-muted-foreground">
                          {session.date}
                        </span>
                        {isRecord ? (
                          <Trophy
                            className="size-3 text-highlight"
                            aria-label="Récord en esta sesión"
                          />
                        ) : null}
                      </span>
                      <span className="flex flex-wrap gap-1.5">
                        {session.sets.map((s, i) => (
                          <span
                            key={i}
                            className={cn(
                              "tabular rounded border px-2 py-1 font-mono text-[0.62rem]",
                              s.kind === "calentamiento"
                                ? "border-dashed border-border text-muted-foreground/60"
                                : "border-border bg-surface-2 text-foreground",
                            )}
                            title={s.kind}
                          >
                            {s.reps ?? "—"} × {formatKg(s.weightKg ?? undefined, exercise.isBodyweight)}
                          </span>
                        ))}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function formatKg(weightKg?: number, isBodyweight = false): string {
  if (weightKg == null) return "—";
  if (isBodyweight && weightKg === 0) return "corporal";
  return `${String(Number(weightKg.toFixed(2))).replace(".", ",")} kg`;
}
