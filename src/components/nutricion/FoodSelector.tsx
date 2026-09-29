"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import { Check, Search, X } from "lucide-react";
import { toast } from "sonner";
import { setFoodVerdictsAction } from "@/app/(app)/nutricion/actions";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ProgressMeter } from "@/components/patterns/ProgressMeter";
import { StatNumber } from "@/components/patterns/StatNumber";
import { FOOD_COUNT, FOOD_GROUPS } from "@/lib/foods";
import { includesLoose } from "@/lib/text";
import { cn } from "@/rr-design/components/cn";

/**
 * El selector de alimentos.
 *
 * Un toque cicla el alimento: me da igual → me gusta → no → me da igual. Con
 * doscientos alimentos, un gesto por alimento es lo único que no cansa; por eso
 * cada grupo tiene además "el resto, sí", que marca de golpe lo que quede
 * neutro.
 *
 * Optimista como la checklist de Colecciones: el alimento cambia en el gesto y
 * la escritura va detrás.
 */

type Verdict = "si" | "no";
type Change = { slug: string; verdict: Verdict | null };
type Filter = "todos" | "pendientes" | "si" | "no";

const NEXT: Record<"none" | Verdict, Verdict | null> = { none: "si", si: "no", no: null };

const FILTERS: [Filter, string][] = [
  ["todos", "Todos"],
  ["pendientes", "Sin decidir"],
  ["si", "Me gustan"],
  ["no", "No"],
];

export function FoodSelector({ initial }: { initial: Record<string, Verdict> }) {
  const [, startTransition] = useTransition();
  const [prefs, apply] = useOptimistic(initial, (current, changes: Change[]) => {
    const next = { ...current };
    for (const c of changes) {
      if (c.verdict) next[c.slug] = c.verdict;
      else delete next[c.slug];
    }
    return next;
  });
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("todos");

  const counts = useMemo(() => {
    const values = Object.values(prefs);
    const si = values.filter((v) => v === "si").length;
    const no = values.length - si;
    return { si, no, pending: FOOD_COUNT - values.length };
  }, [prefs]);

  function save(changes: Change[]) {
    if (changes.length === 0) return;
    startTransition(async () => {
      apply(changes);
      const result = await setFoodVerdictsAction(changes);
      if (!result.ok) toast.error(result.error ?? "No se ha podido guardar.");
    });
  }

  const visible = (slug: string, name: string) => {
    if (!includesLoose(name, query)) return false;
    const v = prefs[slug];
    if (filter === "pendientes") return v === undefined;
    if (filter === "si" || filter === "no") return v === filter;
    return true;
  };

  return (
    <div className="flex flex-col gap-8">
      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
        <div className="dot-grid mask-fade-b pointer-events-none absolute inset-0 -z-10 opacity-30" />
        <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
          <StatNumber
            value={counts.si}
            label="Me gustan"
            sub="entran en el plan"
            tone="accent"
            glow={counts.si > 0}
          />
          <StatNumber value={counts.no} label="Fuera" sub="no aparecerán nunca" />
          <StatNumber
            value={counts.pending}
            label="Sin decidir"
            sub={counts.pending === 0 ? "despensa completa" : "se usan si hace falta"}
          />
        </div>
        <div className="mt-6 max-w-md">
          <ProgressMeter done={FOOD_COUNT - counts.pending} total={FOOD_COUNT} showLabel />
        </div>
      </section>

      <div className="flex flex-col gap-3">
        <label className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground/60" />
          <span className="sr-only">Buscar un alimento</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar un alimento"
            className="w-full rounded-md border border-border bg-surface py-2.5 pl-10 pr-3 font-editorial text-sm text-foreground outline-none placeholder:text-muted-foreground/50 focus:border-accent/60"
          />
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map(([f, label]) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={cn(
                "rounded-full border px-2.5 py-1 font-mono text-[0.55rem] uppercase tracking-[0.14em] outline-none",
                "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
                filter === f
                  ? "border-accent/60 bg-accent/10 text-accent"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
          <span className="ml-auto font-editorial text-xs text-muted-foreground/70">
            Toca para ciclar: me da igual → me gusta → no
          </span>
        </div>
      </div>

      {FOOD_GROUPS.map((g) => {
        const foods = g.foods.filter((f) => visible(f.slug, f.name));
        if (foods.length === 0) return null;
        const pending = g.foods.filter((f) => prefs[f.slug] === undefined);
        return (
          <section key={g.slug} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Eyebrow>
                {g.name} · {g.foods.length - pending.length}/{g.foods.length}
              </Eyebrow>
              {pending.length > 0 ? (
                <button
                  type="button"
                  onClick={() => save(pending.map((f) => ({ slug: f.slug, verdict: "si" })))}
                  className="font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
                >
                  El resto, sí
                </button>
              ) : null}
            </div>
            <ul className="flex flex-wrap gap-1.5">
              {foods.map((f) => {
                const v = prefs[f.slug];
                return (
                  <li key={f.slug}>
                    <button
                      type="button"
                      onClick={() => save([{ slug: f.slug, verdict: NEXT[v ?? "none"] }])}
                      aria-label={`${f.name}: ${v === "si" ? "me gusta" : v === "no" ? "no" : "me da igual"}`}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-3 py-2 font-editorial text-sm outline-none",
                        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
                        v === "si" && "border-accent/60 bg-accent/10 text-foreground",
                        v === "no" &&
                          "border-dashed border-border text-muted-foreground/50 line-through",
                        v === undefined &&
                          "border-border bg-surface text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {v === "si" ? <Check className="size-3.5 text-accent" /> : null}
                      {v === "no" ? <X className="size-3.5" /> : null}
                      {f.name}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
