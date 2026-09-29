import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { moduleByHref } from "@/components/nav-config";
import { MealList } from "@/components/nutricion/MealList";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { cycleWeek, LOAD_GUIDE, MEAL_PLANS, RULES, WEEK_LABELS } from "@/lib/meal-plan";
import { today } from "@/lib/today";
import { DAY_NAMES, weekdayIndex } from "@/lib/week";
import { cn } from "@/rr-design/components/cn";

const MODULE = moduleByHref("/nutricion");

export const metadata: Metadata = {
  title: "Nutrición",
  description: MODULE.blurb,
};

/**
 * El plan de la semana. Arriba, lo de hoy entero: es lo único que hace falta
 * mirar a diario. Debajo, la semana plegada (la actual, o la A, B o C que se
 * pida con `?semana=`) y las reglas que no cambian.
 */
export default async function NutricionPage({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string }>;
}) {
  const day = today();
  const todayIndex = weekdayIndex(day);
  const current = cycleWeek(day);
  const plan = MEAL_PLANS[current][todayIndex];
  const guide = LOAD_GUIDE[plan.load];

  const { semana } = await searchParams;
  const asked = WEEK_LABELS.findIndex((l) => l.toLowerCase() === semana);
  const shown = asked === -1 ? current : asked;

  return (
    <div className="flex flex-col gap-10">
      <ModuleHeader
        item={MODULE}
        actions={
          <div className="flex items-center gap-4">
            {[
              ["/nutricion/compra", "Compra"],
              ["/nutricion/despensa", "Despensa"],
            ].map(([href, text]) => (
              <Link
                key={href}
                href={href}
                className="inline-flex items-center gap-1.5 font-mono text-[0.58rem] uppercase tracking-[0.18em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
              >
                {text}
                <ArrowUpRight className="size-3" />
              </Link>
            ))}
          </div>
        }
      />

      {/* ── Hoy ─────────────────────────────────────────────────────────── */}
      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
        <div className="dot-grid mask-fade-b pointer-events-none absolute inset-0 -z-10 opacity-30" />
        <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
          <div className="flex flex-col gap-4">
            <Eyebrow tone="accent">
              Hoy · {DAY_NAMES[todayIndex]} · semana {WEEK_LABELS[current]}
            </Eyebrow>
            <h2 className="font-display text-4xl leading-none sm:text-5xl">{guide.label}</h2>
            <p className="font-editorial text-base text-foreground/85">{plan.focus}</p>
            <dl className="mt-2 grid gap-3 border-t border-border pt-4 font-editorial text-sm">
              <Portion term="Proteína" value="≈ 175 g, en cada comida principal" />
              <Portion term="Hidrato" value={guide.carbs} />
              <Portion term="Total" value={guide.kcal} />
            </dl>
          </div>
          <MealList meals={plan.meals} />
        </div>
      </section>

      {/* ── La semana ───────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Eyebrow>Semana {WEEK_LABELS[shown]}{shown === current ? " · la actual" : ""}</Eyebrow>
          <div className="flex gap-1.5" role="group" aria-label="Semana del ciclo">
            {WEEK_LABELS.map((l, w) => (
              <Link
                key={l}
                href={`/nutricion?semana=${l.toLowerCase()}`}
                aria-current={w === shown ? "page" : undefined}
                className={cn(
                  "grid size-7 place-items-center rounded-full border font-mono text-[0.6rem] outline-none",
                  "transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-accent",
                  w === shown
                    ? "border-accent/60 bg-accent/10 text-accent"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {l}
              </Link>
            ))}
          </div>
        </div>
        <div className="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-surface">
          {MEAL_PLANS[shown].map((d, i) => (
            <details key={DAY_NAMES[i]} className="group">
              <summary
                className={cn(
                  "flex cursor-pointer list-none items-baseline gap-4 px-4 py-3.5 outline-none",
                  "transition-colors duration-150 hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent",
                )}
              >
                <span
                  className={cn(
                    "w-24 shrink-0 font-display text-lg leading-none",
                    shown === current && i === todayIndex && "text-accent",
                  )}
                >
                  {DAY_NAMES[i]}
                </span>
                <span className="w-24 shrink-0 font-mono text-[0.52rem] uppercase tracking-[0.18em] text-muted-foreground">
                  {LOAD_GUIDE[d.load].label}
                </span>
                <span className="hidden min-w-0 flex-1 truncate font-editorial text-sm text-muted-foreground sm:block">
                  {d.focus}
                </span>
                <span className="ml-auto font-mono text-xs text-muted-foreground transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-open:rotate-45 motion-reduce:transition-none">
                  +
                </span>
              </summary>
              <div className="px-4 pb-5 pt-1">
                <MealList meals={d.meals} />
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* ── Reglas ──────────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-4">
        <Eyebrow>Lo que no cambia</Eyebrow>
        <div className="grid gap-3 sm:grid-cols-2">
          {RULES.map((r) => (
            <article key={r.title} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-5">
              <h3 className="font-mono text-[0.6rem] uppercase tracking-[0.22em] text-muted-foreground">
                {r.title}
              </h3>
              <p className="font-editorial text-sm leading-relaxed text-foreground/85">{r.body}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function Portion({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex gap-4">
      <dt className="w-20 shrink-0 font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground">
        {term}
      </dt>
      <dd className="text-foreground/85">{value}</dd>
    </div>
  );
}
