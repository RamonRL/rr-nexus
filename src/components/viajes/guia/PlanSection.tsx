"use client";

import { Bus, ChevronDown, Footprints, Map as MapIcon, Plane, Sparkles, Sunrise, Sunset, UtensilsCrossed } from "lucide-react";
import { useState } from "react";
import { catColor, DAY_LABEL, PRICE_LABEL } from "@/components/viajes/guia/cats";
import { useGuide } from "@/components/viajes/guia/context";
import { DoneButton, PlaceCard } from "@/components/viajes/guia/PlaceCard";
import { type Block, type BlockKind, type DayKey, type GuideDay, hourOf } from "@/lib/trip-guide";
import { cn } from "@/rr-design/components/cn";

const KIND: Record<BlockKind, { label: string; icon: typeof Plane }> = {
  visita: { label: "Visita", icon: Footprints },
  comida: { label: "Comer", icon: UtensilsCrossed },
  traslado: { label: "Traslado", icon: Bus },
  vuelo: { label: "Vuelo", icon: Plane },
  libre: { label: "Hueco libre", icon: Sparkles },
};

/** El bloque en curso: el último que ya ha empezado. Solo el día que toca. */
function currentIndex(blocks: Block[], now: string | null): number {
  if (!now) return -1;
  const h = hourOf(now);
  let at = -1;
  blocks.forEach((b, i) => {
    if (hourOf(b.at) <= h) at = i;
  });
  return at;
}

export function PlanSection({
  days,
  day,
  onDay,
  today,
  now,
  sun,
  onRoute,
}: {
  days: GuideDay[];
  day: DayKey;
  onDay: (d: DayKey) => void;
  today: DayKey | null;
  now: string;
  sun: { rise: string; set: string };
  onRoute: (d: DayKey) => void;
}) {
  const current = days.find((d) => d.key === day)!;
  const [planB, setPlanB] = useState(false);
  const blocks = planB && current.alt ? current.alt.blocks : current.blocks;
  const live = currentIndex(blocks, today === day ? now : null);

  return (
    <div className="flex flex-col gap-6">
      {/* Los cuatro días: grandes, para el pulgar. */}
      <div className="grid grid-cols-4 gap-2">
        {days.map((d) => (
          <button
            key={d.key}
            type="button"
            onClick={() => {
              onDay(d.key);
              setPlanB(false);
            }}
            aria-pressed={d.key === day}
            className={cn(
              "relative flex flex-col items-start gap-1 overflow-hidden rounded-lg border px-3 py-3 text-left outline-none",
              "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
              d.key === day ? "border-accent bg-surface-2 shadow-[0_0_28px_-10px_var(--color-accent)]" : "border-border bg-surface hover:bg-surface-2",
            )}
          >
            <span className="font-mono text-[0.55rem] uppercase tracking-[0.28em] text-muted-foreground">
              {DAY_LABEL[d.key]}
              {today === d.key ? <span className="text-accent"> · hoy</span> : null}
            </span>
            <span className={cn("tabular font-display text-4xl leading-none", d.key === day && "text-accent")}>
              {d.date.slice(8)}
            </span>
            <span className="hidden truncate text-xs text-muted-foreground sm:block sm:max-w-full">{d.title}</span>
          </button>
        ))}
      </div>

      <header key={day} className="rise-in relative isolate overflow-hidden rounded-lg border border-border px-5 py-6 sm:px-7">
        <div className="dot-grid pointer-events-none absolute inset-0 -z-10 opacity-40" />
        <div className="spotlight pointer-events-none absolute inset-0 -z-10" />
        <p className="font-mono text-[0.58rem] uppercase tracking-[0.3em] text-accent">
          Día {days.indexOf(current) + 1} de {days.length}
        </p>
        <h2 className="mt-2 font-display text-3xl leading-[0.95] sm:text-4xl">{current.title}</h2>
        <p className="mt-3 max-w-prose font-editorial text-sm leading-relaxed text-muted-foreground">{current.mood}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.18em] text-muted-foreground">
            <Sunrise className="size-3.5 text-highlight" /> {sun.rise}
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.18em] text-muted-foreground">
            <Sunset className="size-3.5 text-highlight" /> {sun.set}
          </span>
          <button
            type="button"
            onClick={() => onRoute(day)}
            className="inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.18em] text-accent outline-none hover:underline focus-visible:underline"
          >
            <MapIcon className="size-3.5" /> La ruta del día en el mapa
          </button>
        </div>

        {current.alt ? (
          <div className="mt-5 flex flex-col gap-3">
            <div className="inline-flex self-start rounded-full border border-border bg-bg/60 p-1">
              {[false, true].map((b) => (
                <button
                  key={String(b)}
                  type="button"
                  onClick={() => setPlanB(b)}
                  aria-pressed={planB === b}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 font-mono text-[0.6rem] uppercase tracking-[0.16em] outline-none",
                    "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
                    planB === b ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {b ? "Plan B · Rin" : "Plan A · Zúrich"}
                </button>
              ))}
            </div>
            {planB ? (
              <p className="rise-in max-w-prose rounded-md border border-highlight/25 bg-highlight/[0.06] px-3 py-2 font-editorial text-sm leading-relaxed">
                {current.alt.verdict}
              </p>
            ) : null}
          </div>
        ) : null}
      </header>

      <ol key={`${day}-${planB}`} className="relative flex flex-col">
        {blocks.map((block, i) => (
          <BlockRow key={`${block.at}-${i}`} block={block} live={i === live} last={i === blocks.length - 1} index={i} />
        ))}
      </ol>
    </div>
  );
}

function BlockRow({ block, live, last, index }: { block: Block; live: boolean; last: boolean; index: number }) {
  const { place } = useGuide();
  const [open, setOpen] = useState<string | null>(null);
  const meta = KIND[block.kind];
  const main = block.place ? place(block.place) : undefined;
  const meal = block.kind === "comida" && (block.options?.length ?? 0) > 0;

  return (
    <li
      className="rise-in grid grid-cols-[3.25rem_minmax(0,1fr)] gap-3 sm:grid-cols-[4rem_minmax(0,1fr)]"
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
    >
      <div className="flex flex-col items-center">
        <span className={cn("tabular pt-3 font-mono text-[0.72rem]", live ? "text-accent" : "text-muted-foreground")}>
          {block.at}
        </span>
        {!last ? <span className="mt-2 w-px flex-1 bg-border" /> : null}
      </div>

      <div
        className={cn(
          "mb-3 rounded-lg border px-4 py-3",
          live ? "border-accent bg-surface-2 shadow-[0_0_32px_-12px_var(--color-accent)]" : "border-border bg-surface",
          block.kind === "traslado" || block.kind === "vuelo" ? "bg-transparent" : "",
        )}
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 font-mono text-[0.55rem] uppercase tracking-[0.24em] text-muted-foreground">
              <meta.icon className="size-3" />
              {live ? <span className="text-accent">Ahora · </span> : null}
              {meta.label}
            </p>
            <h3 className={cn("mt-1 font-semibold leading-snug", block.kind === "traslado" && "font-normal text-muted-foreground")}>
              {block.title}
            </h3>
            {block.text ? <p className="mt-1 font-editorial text-sm leading-relaxed text-muted-foreground">{block.text}</p> : null}
            {block.cost ? (
              <p className="mt-1.5 font-mono text-[0.6rem] uppercase tracking-[0.14em] text-highlight">{block.cost}</p>
            ) : null}
          </div>
          {main && block.kind === "visita" ? <DoneButton id={main.id} label={main.name} compact /> : null}
        </div>

        {main && block.kind !== "traslado" && block.kind !== "vuelo" && !meal ? (
          <Expander label={main.name} open={open === main.id} onToggle={() => setOpen(open === main.id ? null : main.id)} cat={main.cat}>
            <PlaceCard place={main} />
          </Expander>
        ) : null}

        {meal ? (
          <div className="mt-3 flex flex-col gap-2">
            <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
              {block.options!.map((id) => {
                const p = place(id)!;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setOpen(open === id ? null : id)}
                    aria-expanded={open === id}
                    style={catColor(p.cat)}
                    className={cn(
                      "flex shrink-0 flex-col items-start rounded-md border px-3 py-2 text-left outline-none",
                      "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
                      open === id ? "border-[var(--c)] bg-surface-2" : "border-border hover:bg-surface-2",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-sm">
                      <span className="size-1.5 rounded-full bg-[var(--c)]" />
                      {p.name}
                    </span>
                    <span className="tabular font-mono text-[0.55rem] uppercase tracking-[0.14em] text-muted-foreground">
                      {p.food ? `CHF ${PRICE_LABEL[p.food.tier]}` : "Mercadillo"} · {p.area}
                    </span>
                  </button>
                );
              })}
            </div>
            {open && place(open) ? (
              <div className="rise-in rounded-md border border-border bg-bg/40 p-4">
                <PlaceCard place={place(open)!} />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}

function Expander({
  label,
  open,
  onToggle,
  cat,
  children,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  cat: Parameters<typeof catColor>[0];
  children: React.ReactNode;
}) {
  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        style={catColor(cat)}
        className="inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground outline-none hover:text-foreground focus-visible:text-accent"
      >
        <span className="size-1.5 rounded-full bg-[var(--c)]" />
        {label}
        <ChevronDown
          className={cn("size-3.5 transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none", open && "rotate-180")}
        />
      </button>
      {open ? <div className="rise-in mt-3 rounded-md border border-border bg-bg/40 p-4">{children}</div> : null}
    </div>
  );
}
