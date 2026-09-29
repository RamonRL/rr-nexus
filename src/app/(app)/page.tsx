import Link from "next/link";
import { ArrowUpRight, TrendingDown, TrendingUp } from "lucide-react";
import { HabitToggleList } from "@/components/habits/HabitToggleList";
import { WeekPlan } from "@/components/WeekPlan";
import { moduleByHref, moduleItems } from "@/components/nav-config";
import {
  BridgeStrip,
  type BridgeState,
  type BridgeStat,
} from "@/components/patterns/BridgeStrip";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ModuleRow } from "@/components/patterns/ModuleRow";
import { StatNumber } from "@/components/patterns/StatNumber";
import {
  getBodySummary,
  getHabits,
  getModuleCounts,
  getRecentActivity,
} from "@/db/queries";
import { fetchAcademyProgress, summarizeAcademy } from "@/lib/bridges/rr-academy";
import { euros, fetchFinanceSnapshot } from "@/lib/bridges/rr-finance";
import { externalLinks } from "@/lib/bridges/links";
import { APP_TAGLINE } from "@/lib/brand";
import { longDate, today } from "@/lib/today";
import { weekdayIndex } from "@/lib/week";
import { cn } from "@/rr-design/components/cn";
import { PageHeader } from "@/rr-design/components/PageHeader";
import { Reveal } from "@/rr-design/components/Reveal";

export default async function PanelPage() {
  const day = today();

  // Todo en paralelo: los puentes salen a la red y no deben encadenarse. Ninguna
  // de estas promesas puede rechazar (las de base devuelven vacío, las de puente
  // devuelven { ok: false }), así que no hace falta Promise.allSettled.
  const [habits, body, counts, activity, academy, finance] = await Promise.all([
    getHabits(day),
    getBodySummary(day),
    getModuleCounts(day),
    getRecentActivity(6),
    fetchAcademyProgress(),
    fetchFinanceSnapshot(),
  ]);

  const links = externalLinks();

  const doneToday = habits.filter((h) => h.doneToday).length;
  const bestStreak = habits.reduce((max, h) => Math.max(max, h.streak), 0);
  const academySummary = academy.ok ? summarizeAcademy(academy.courses) : null;

  /** Cifra viva de cada módulo para el marcador. `undefined` pinta un guion. */
  const metrics: Record<string, { value?: React.ReactNode; note?: string }> = {
    "/gimnasio": counts.workouts30d
      ? { value: counts.workouts30d, note: "sesiones · 30 días" }
      : {},
    "/nutricion": {},
    "/salud": body.latestWeight
      ? { value: body.latestWeight.toFixed(1), note: "kg" }
      : {},
    "/habitos": { value: `${doneToday}/${habits.length}`, note: "hoy" },
    "/objetivos": counts.activeGoals
      ? { value: counts.activeGoals, note: "metas activas" }
      : {},
    "/diario": counts.journal30d
      ? { value: counts.journal30d, note: "entradas · 30 días" }
      : {},
    "/finanzas": finance.ok
      ? { value: euros(finance.snapshot.netWorth, true), note: "patrimonio" }
      : {},
    "/formacion": academySummary
      ? { value: `${academySummary.pct}%`, note: `${academySummary.inProgress} en curso` }
      : {},
    "/trabajo": {},
    "/lecturas": {},
    "/viajes": {},
    "/hogar": {},
  };

  return (
    <div className="flex flex-col gap-14">
      {/* ── Banda héroe ──────────────────────────────────────────────────── */}
      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-10 sm:px-9 sm:py-12">
        <div className="dot-grid mask-fade-b pointer-events-none absolute inset-0 -z-10 opacity-40" />
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-8">
          <PageHeader
            eyebrow={APP_TAGLINE}
            title="Hoy"
            description={capitalize(longDate())}
            className="min-w-0 flex-1"
          />
          {bestStreak > 0 ? (
            <StatNumber
              value={bestStreak}
              label="Racha viva más larga"
              sub={bestStreak === 1 ? "1 día seguido" : `${bestStreak} días seguidos`}
              tone="accent"
              glow
              className="shrink-0"
            />
          ) : (
            <StatNumber
              value="—"
              label="Racha viva más larga"
              sub="Marca algo hoy y empieza"
              className="shrink-0"
            />
          )}
        </div>
      </section>

      <Reveal>
        <WeekPlan todayIndex={weekdayIndex(day)} />
      </Reveal>

      {/* ── Marcador de sistemas + columna del día ───────────────────────── */}
      <div className="grid gap-8 lg:grid-cols-[1.7fr_1fr]">
        <Reveal>
          <section className="flex flex-col gap-4">
            <Eyebrow>Sistemas · {moduleItems.length}</Eyebrow>
            <div className="overflow-hidden rounded-lg border border-border bg-surface">
              <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-2 px-4 py-2">
                <span className="font-mono text-[0.6rem] uppercase tracking-[0.22em] text-muted-foreground">
                  Módulo
                </span>
                <span className="font-mono text-[0.6rem] uppercase tracking-[0.22em] text-muted-foreground">
                  Estado
                </span>
              </div>
              <div className="divide-y divide-border/60">
                {moduleItems.map((item) => {
                  const metric = metrics[item.href] ?? {};
                  return (
                    <ModuleRow
                      key={item.href}
                      item={item}
                      value={metric.value}
                      note={metric.note}
                      dim={metric.value === undefined}
                    />
                  );
                })}
              </div>
            </div>
          </section>
        </Reveal>

        <div className="flex flex-col gap-8">
          <Reveal delay={70}>
            <section className="flex flex-col gap-4">
              <Eyebrow>Hábitos de hoy</Eyebrow>
              <div className="rounded-lg border border-border bg-surface p-2">
                <HabitToggleList
                  habits={habits.map((h) => ({
                    id: h.id,
                    name: h.name,
                    doneToday: h.doneToday,
                    streak: h.streak,
                  }))}
                  date={day}
                  compact
                />
              </div>
              <Link
                href="/habitos"
                className="self-start font-mono text-[0.6rem] uppercase tracking-[0.22em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
              >
                Ver el histórico completo
              </Link>
            </section>
          </Reveal>

          <Reveal delay={140}>
            <section className="flex flex-col gap-4">
              <Eyebrow>Últimos movimientos</Eyebrow>
              {activity.length > 0 ? (
                <ol className="flex flex-col gap-3.5">
                  {activity.map((row) => (
                    <li key={row.id} className="flex gap-3">
                      <span className="tabular w-11 shrink-0 pt-px font-mono text-[0.58rem] uppercase tracking-[0.12em] text-muted-foreground/60">
                        {relativeTime(row.at)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-editorial text-sm leading-snug text-foreground/85">
                          {row.summary}
                        </span>
                        <Link
                          href={row.module}
                          className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground/60 outline-none hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          {row.module.replace("/", "")}
                        </Link>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="font-editorial text-sm text-muted-foreground">
                  Nada registrado todavía. En cuanto se marque un hábito o se
                  apunte un peso, aparecerá aquí.
                </p>
              )}
            </section>
          </Reveal>
        </div>
      </div>

      {/* ── Puentes con los sistemas externos ───────────────────────────── */}
      <Reveal delay={70}>
        <section className="flex flex-col gap-4">
          <Eyebrow>Puentes</Eyebrow>
          <div className="flex flex-col gap-4">
            <BridgeStrip
              item={moduleByHref("/finanzas")}
              href={links["rr-finance"]}
              state={toBridgeState(finance)}
              stats={financeStats(finance)}
            />
            <BridgeStrip
              item={moduleByHref("/formacion")}
              href={links["rr-academy"]}
              state={toBridgeState(academy)}
              stats={academyStats(academySummary)}
            />
            <BridgeStrip
              item={moduleByHref("/trabajo")}
              href={links["rr-coworker"]}
              state={{ kind: "local_only" }}
            />
          </div>
        </section>
      </Reveal>

      {/* Tendencia de peso: una nota discreta, no un módulo entero. */}
      {body.latestWeight ? (
        <Reveal delay={140}>
          <section className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-dashed border-border px-5 py-4">
            <Eyebrow rule={false}>Tendencia de peso</Eyebrow>
            <span className="flex items-center gap-2 font-editorial text-sm text-muted-foreground">
              {body.direction === "baja" ? (
                <TrendingDown className="size-4 text-success" />
              ) : body.direction === "sube" ? (
                <TrendingUp className="size-4 text-warning" />
              ) : null}
              <span>
                <strong
                  className={cn(
                    "font-semibold",
                    body.direction === "baja" && "text-success",
                    body.direction === "sube" && "text-warning",
                    body.direction === "estable" && "text-foreground",
                  )}
                >
                  {body.direction === "baja"
                    ? "Bajando"
                    : body.direction === "sube"
                      ? "Subiendo"
                      : "Estable"}
                </strong>{" "}
                — {body.latestWeight.toFixed(1)} kg el {body.latestDate}, sobre{" "}
                {body.samples} pesajes.
              </span>
            </span>
            <Link
              href="/salud"
              className="ml-auto inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground outline-none hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
            >
              Salud
              <ArrowUpRight className="size-3" />
            </Link>
          </section>
        </Reveal>
      ) : null}
    </div>
  );
}

/* ── Helpers de presentación ──────────────────────────────────────────────── */

function toBridgeState(result: { ok: boolean; reason?: string }): BridgeState {
  if (result.ok) return { kind: "ok" };
  if (result.reason === "not_configured") return { kind: "not_configured" };
  return { kind: "error", reason: result.reason ?? "desconocido" };
}

function financeStats(
  finance: Awaited<ReturnType<typeof fetchFinanceSnapshot>>,
): BridgeStat[] {
  if (!finance.ok) return [];
  const s = finance.snapshot;
  // La tira es ancha y las cuatro cifras caben enteras; solo la fila del
  // marcador (w-24) necesita la notación compacta.
  return [
    { label: "Patrimonio", value: euros(s.netWorth) },
    { label: "Líquido", value: euros(s.liquid) },
    {
      label: "Cartera",
      value: euros(s.invested),
      tone: s.returnPct == null ? undefined : s.returnPct >= 0 ? "up" : "down",
    },
    {
      label: "Este mes",
      value: euros(s.monthBalance),
      // Sin movimientos no hay nada que colorear de verde.
      tone:
        s.monthIncome === 0 && s.monthExpenses === 0
          ? undefined
          : s.monthBalance >= 0
            ? "up"
            : "down",
    },
  ];
}

function academyStats(
  summary: ReturnType<typeof summarizeAcademy> | null,
): BridgeStat[] {
  if (!summary) return [];
  return [
    { label: "Progreso", value: `${summary.pct}%` },
    { label: "En curso", value: String(summary.inProgress) },
    { label: "Terminados", value: String(summary.finished) },
    { label: "Catálogo", value: String(summary.courses) },
  ];
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Antigüedad compacta: "3 h", "2 d". Suficiente para un feed. */
function relativeTime(epochSeconds: number): string {
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - epochSeconds);
  if (diff < 3600) return `${Math.max(1, Math.floor(diff / 60))} min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h`;
  return `${Math.floor(diff / 86400)} d`;
}
