import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Play } from "lucide-react";
import { MonthCalendar } from "@/components/gym/MonthCalendar";
import { VolumeByMuscle } from "@/components/gym/VolumeByMuscle";
import { WeeklyVolume } from "@/components/gym/WeeklyVolume";
import { moduleByHref } from "@/components/nav-config";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { RoadmapEmptyState } from "@/components/patterns/RoadmapEmptyState";
import { StatNumber } from "@/components/patterns/StatNumber";
import {
  getGymSummary,
  getPersonalRecords,
  getRoutines,
  getWorkoutHistory,
} from "@/db/gym-queries";
import { formatMinutes } from "@/lib/gym";
import { daysBetween } from "@/lib/metrics";
import { today } from "@/lib/today";

const MODULE = moduleByHref("/gimnasio");

export const metadata: Metadata = {
  title: "Gimnasio",
  description: MODULE.blurb,
};

export default async function GimnasioPage() {
  const day = today();
  const [summary, history, records, routines] = await Promise.all([
    getGymSummary(day),
    getWorkoutHistory(12),
    getPersonalRecords(),
    getRoutines(),
  ]);

  const hasData = summary.totalSessions > 0;

  return (
    <div className="flex flex-col gap-12">
      <ModuleHeader
        item={MODULE}
        actions={
          <Link
            href="/gimnasio/sesion"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-primary-foreground shadow-accent outline-none transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:-translate-y-px focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <Play className="size-3.5 fill-current" />
            Empezar sesión
          </Link>
        }
      />

      {!hasData ? (
        <RoadmapEmptyState item={MODULE} planned={PLANNED} />
      ) : (
        <>
          {/* ── Cifras ──────────────────────────────────────────────────── */}
          <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
            <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
            <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
              <StatNumber
                value={summary.streakWeeks}
                label="Semanas seguidas"
                sub={
                  summary.streakWeeks === 0
                    ? "Con 3 sesiones cuenta la semana"
                    : summary.streakWeeks === 1
                      ? "1 semana cumpliendo"
                      : `${summary.streakWeeks} semanas cumpliendo`
                }
                tone="accent"
                glow={summary.streakWeeks >= 4}
              />
              <StatNumber
                value={summary.sessions30d}
                label="Sesiones · 30 días"
                sub={
                  summary.sessions30d >= 16
                    ? "Cuatro por semana, en objetivo"
                    : "Por debajo de cuatro por semana"
                }
                tone={summary.sessions30d >= 16 ? "success" : "foreground"}
              />
              <StatNumber
                value={formatTonnage(summary.volume7d)}
                label="Volumen esta semana"
                sub={volumeComparison(summary.volume7d, summary.volumePrev4wAvg)}
              />
              {summary.lastDate ? (
                <StatNumber
                  value={daysBetween(day, summary.lastDate)}
                  label="Días desde la última"
                  sub={summary.lastName ?? undefined}
                />
              ) : null}
            </div>
          </section>

          {/* ── Rutinas ─────────────────────────────────────────────────── */}
          {routines.length > 0 ? (
            <section className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Eyebrow>Rutinas</Eyebrow>
                <Link
                  href="/gimnasio/rutinas"
                  className="inline-flex items-center gap-1.5 font-mono text-[0.58rem] uppercase tracking-[0.18em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Pencil className="size-3" />
                  Editar rutinas
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {routines.map((routine) => (
                  <Link
                    key={routine.slug}
                    href="/gimnasio/sesion"
                    className="group flex flex-col gap-2 rounded-lg border border-border bg-surface p-4 outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-accent/50 focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-display text-xl leading-none">{routine.name}</span>
                      <Play className="size-3.5 shrink-0 fill-current text-muted-foreground transition-colors duration-150 group-hover:text-accent" />
                    </span>
                    <span className="font-mono text-[0.52rem] uppercase tracking-[0.18em] text-muted-foreground">
                      {routine.exercises.length} ejercicios
                    </span>
                    <span className="line-clamp-2 font-editorial text-xs text-muted-foreground">
                      {routine.exercises.map((e) => e.name).join(" · ")}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {/* ── Últimas sesiones ────────────────────────────────────────── */}
          <section className="flex flex-col gap-4">
            <Eyebrow>Últimas sesiones</Eyebrow>
            {history.length > 0 ? (
              <div className="overflow-hidden rounded-lg border border-border bg-surface">
                <div className="grid grid-cols-[auto_1fr_auto_auto] gap-3 border-b border-border bg-surface-2 px-4 py-2 font-mono text-[0.52rem] uppercase tracking-[0.2em] text-muted-foreground">
                  <span className="w-20">Fecha</span>
                  <span>Sesión</span>
                  <span className="w-16 text-right">Series</span>
                  <span className="w-20 text-right">Volumen</span>
                </div>
                <div className="divide-y divide-border/60">
                  {history.map((w) => (
                    <Link
                      key={w.id}
                      href={`/gimnasio/sesion/${w.id}`}
                      className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-3 px-4 py-2.5 outline-none transition-colors duration-150 hover:bg-surface-2/60 focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <span className="tabular w-20 font-mono text-[0.62rem] text-muted-foreground">
                        {w.date.slice(5)}
                      </span>
                      <span className="min-w-0 truncate text-sm text-foreground">
                        {w.name}
                        {w.durationMin ? (
                          <span className="ml-2 font-mono text-[0.55rem] uppercase tracking-[0.14em] text-muted-foreground/70">
                            {formatMinutes(w.durationMin * 60)}
                          </span>
                        ) : null}
                      </span>
                      <span className="tabular w-16 text-right font-mono text-xs text-muted-foreground">
                        {w.workingSets}
                      </span>
                      <span className="tabular w-20 text-right font-display text-base leading-none">
                        {formatTonnage(w.volume)}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center font-editorial text-sm text-muted-foreground">
                Todavía no hay sesiones registradas.
              </p>
            )}
          </section>

          {/* ── Calendario y volumen semanal ────────────────────────────────
              En escritorio van lado a lado y a la misma altura: el mes responde
              "¿fui?" y las semanas "¿cuánto?". En móvil se apilan. */}
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-stretch">
            <section className="flex flex-col gap-4">
              <Eyebrow>Asistencia</Eyebrow>
              <div className="flex-1 rounded-lg border border-border bg-surface p-4 sm:p-5">
                <MonthCalendar
                  volumeByDate={summary.volumeByDate}
                  sessionsByDate={summary.sessionsByDate}
                  today={day}
                />
              </div>
            </section>

            <section className="flex flex-col gap-4">
              <Eyebrow>Volumen semanal</Eyebrow>
              <div className="flex min-h-[18rem] flex-1 flex-col rounded-lg border border-border bg-surface p-4 sm:p-5">
                <WeeklyVolume weeks={summary.weeklyVolume} className="flex-1" />
              </div>
            </section>
          </div>

          {/* ── Volumen y récords ───────────────────────────────────────── */}
          <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr]">
            <section className="flex flex-col gap-4">
              <Eyebrow>Volumen por grupo muscular</Eyebrow>
              <div className="rounded-lg border border-border bg-surface p-4 sm:p-5">
                <VolumeByMuscle current={summary.muscleWeek} previous={summary.musclePrev} />
              </div>
            </section>

            <section className="flex flex-col gap-4">
              <Eyebrow>Récords personales</Eyebrow>
              {records.length > 0 ? (
                <div className="overflow-hidden rounded-lg border border-border bg-surface">
                  <div className="grid grid-cols-[1fr_auto_auto] gap-3 border-b border-border bg-surface-2 px-4 py-2 font-mono text-[0.52rem] uppercase tracking-[0.2em] text-muted-foreground">
                    <span>Ejercicio</span>
                    <span className="w-20 text-right">Mejor serie</span>
                    <span className="w-16 text-right">1RM est.</span>
                  </div>
                  <div className="divide-y divide-border/60">
                    {records.slice(0, 10).map((r) => (
                      <Link
                        key={r.slug}
                        href={`/gimnasio/ejercicios/${r.slug}`}
                        className="grid grid-cols-[1fr_auto_auto] items-center gap-3 px-4 py-2.5 outline-none transition-colors duration-150 hover:bg-surface-2/60 focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm text-foreground">{r.name}</span>
                          <span className="font-mono text-[0.5rem] uppercase tracking-[0.18em] text-muted-foreground/70">
                            {r.muscleGroup} · {r.records.bestWeight?.date}
                          </span>
                        </span>
                        <span className="tabular w-20 text-right font-mono text-xs text-foreground">
                          {r.records.bestWeight?.reps} × {formatKg(r.records.bestWeight?.weightKg)}
                        </span>
                        <span className="tabular w-16 text-right font-display text-base leading-none text-accent">
                          {Math.round(r.records.bestE1rm?.value ?? 0)}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="font-editorial text-sm text-muted-foreground">
                  Los récords aparecen en cuanto haya series con peso registradas.
                </p>
              )}
            </section>
          </div>

          {/* ── Sesiones recientes ──────────────────────────────────────── */}
        </>
      )}
    </div>
  );
}

function volumeComparison(current: number, previousAvg: number): string {
  if (previousAvg <= 0) return "Primera semana con datos";
  const delta = (current - previousAvg) / previousAvg;
  if (Math.abs(delta) < 0.1) return "En línea con el mes anterior";
  const pct = Math.abs(Math.round(delta * 100));
  return delta > 0 ? `Un ${pct}% más que la media` : `Un ${pct}% menos que la media`;
}

/**
 * Tonelaje. Con una sola sesión registrada, "0 t" no dice nada, así que por
 * debajo de la tonelada se muestran los kilos.
 */
function formatTonnage(volume: number): string {
  if (volume <= 0) return "—";
  if (volume < 1000) return `${Math.round(volume).toLocaleString("es-ES")} kg`;
  const tonnes = volume / 1000;
  return `${tonnes.toFixed(tonnes < 10 ? 1 : 0).replace(".", ",")} t`;
}

function formatKg(weightKg?: number): string {
  if (weightKg == null) return "—";
  return `${String(Number(weightKg.toFixed(2))).replace(".", ",")} kg`;
}

const PLANNED = [
  "Editor de rutinas: crear, reordenar y ajustar series y reps",
  "Notas por ejercicio, para recordar alturas de banco y agarres",
  "Gráfica de volumen semanal a lo largo del año",
  "Superseries y series descendentes con su propio flujo",
  "Exportar el histórico a CSV",
];
