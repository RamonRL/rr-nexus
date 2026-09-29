import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { moduleByHref } from "@/components/nav-config";
import { HomeLunchToggles } from "@/components/nutricion/HomeLunchToggles";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { getHomeLunches } from "@/db/queries";
import { cycleWeek, WEEK_LABELS } from "@/lib/meal-plan";
import { addDays } from "@/lib/metrics";
import { type Line, shoppingList } from "@/lib/shopping";
import { today } from "@/lib/today";
import { weekdayIndex } from "@/lib/week";
import { cn } from "@/rr-design/components/cn";

const MODULE = moduleByHref("/nutricion");

export const metadata: Metadata = {
  title: "Compra · Nutrición",
  description: "La lista de la compra de las próximas semanas del plan.",
};

const shortDate = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });
const label = (date: string) => shortDate.format(new Date(`${date}T12:00:00Z`));

/**
 * La compra de una tanda de una a tres semanas, empezando por la actual. Lo que
 * aguanta sale sumado para toda la tanda; lo fresco, por semana.
 */
export default async function CompraPage({
  searchParams,
}: {
  searchParams: Promise<{ semanas?: string }>;
}) {
  const requested = Number((await searchParams).semanas);
  const horizon = [1, 2, 3].includes(requested) ? requested : 2;

  const day = today();
  const firstMonday = addDays(day, -weekdayIndex(day));
  const mondays = Array.from({ length: horizon }, (_, w) => addDays(firstMonday, w * 7));
  const home = new Set(await getHomeLunches(firstMonday, addDays(firstMonday, horizon * 7 - 1)));

  const weeks = mondays.map((monday) => {
    const dates = Array.from({ length: 5 }, (_, d) => addDays(monday, d));
    return { monday, dates, cycle: cycleWeek(monday), homeLunch: dates.map((d) => home.has(d)) };
  });
  const list = shoppingList(weeks);

  return (
    <div className="flex flex-col gap-10">
      <ModuleHeader
        item={MODULE}
        actions={
          <Link
            href="/nutricion"
            className="inline-flex items-center gap-1.5 font-mono text-[0.58rem] uppercase tracking-[0.18em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="size-3" />
            Volver al plan
          </Link>
        }
      />

      <section className="spotlight relative isolate flex flex-col gap-6 overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
        <div className="dot-grid mask-fade-b pointer-events-none absolute inset-0 -z-10 opacity-30" />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-3">
            <Eyebrow tone="accent">La compra</Eyebrow>
            <h2 className="font-display text-4xl leading-none sm:text-5xl">
              {horizon === 1 ? "Esta semana" : `${horizon} semanas`}
            </h2>
          </div>
          <div className="flex gap-1.5" role="group" aria-label="Semanas que cubre la compra">
            {[1, 2, 3].map((n) => (
              <Link
                key={n}
                href={`/nutricion/compra?semanas=${n}`}
                aria-current={n === horizon ? "page" : undefined}
                className={cn(
                  "rounded-full border px-3 py-1 font-mono text-[0.55rem] uppercase tracking-[0.14em] outline-none",
                  "transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-accent",
                  n === horizon
                    ? "border-accent/60 bg-accent/10 text-accent"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {n} {n === 1 ? "semana" : "semanas"}
              </Link>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-border pt-5">
          <p className="font-editorial text-sm text-muted-foreground">
            Marca los días que comes en casa. El resto se da por cantina y su comida no se compra.
          </p>
          {weeks.map((w) => (
            <div key={w.monday} className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className="w-44 font-mono text-[0.58rem] uppercase tracking-[0.18em] text-muted-foreground">
                Semana {WEEK_LABELS[w.cycle]} · {label(w.monday)}
              </span>
              <HomeLunchToggles dates={w.dates} home={w.dates.filter((d) => home.has(d))} />
            </div>
          ))}
        </div>
      </section>

      <ListSection
        title={horizon === 1 ? "Despensa" : "Despensa, para toda la tanda"}
        hint="Aguanta semanas: se compra una vez."
        lines={list.pantry}
      />

      {weeks.map((w, i) => (
        <ListSection
          key={w.monday}
          title={`Fresco · semana ${WEEK_LABELS[w.cycle]}, del ${label(w.monday)}`}
          hint={i === 0 ? "Para esta semana." : "Cómpralo esa semana, o congela la carne y el pescado el día de la compra."}
          lines={list.fresh[i]}
        />
      ))}

      <p className="font-editorial text-xs text-muted-foreground/70">
        Los platos de referencia del fin de semana (la comida del sábado, la cena del sábado y la comida libre
        del domingo) no entran: se compran según lo que decidas ese día.
      </p>
    </div>
  );
}

function ListSection({ title, hint, lines }: { title: string; hint: string; lines: Line[] }) {
  const sections = [...new Set(lines.map((l) => l.section))];
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Eyebrow>{title}</Eyebrow>
        <span className="font-editorial text-xs text-muted-foreground">{hint}</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {sections.map((section) => (
          <div key={section} className="rounded-lg border border-border bg-surface p-4">
            <h3 className="mb-3 font-mono text-[0.55rem] uppercase tracking-[0.22em] text-muted-foreground">
              {section}
            </h3>
            <ul className="flex flex-col gap-2">
              {lines
                .filter((l) => l.section === section)
                .map((l) => (
                  <li key={l.id} className="flex items-baseline justify-between gap-4 font-editorial text-sm">
                    <span className={l.amount === null ? "text-muted-foreground" : "text-foreground/90"}>
                      {l.name}
                    </span>
                    <span className="tabular shrink-0 text-right text-muted-foreground">{l.label}</span>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
