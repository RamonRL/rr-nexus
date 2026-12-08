"use client";

import { BookOpen, CalendarCheck, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { FOOD_SECTIONS, PRICE_LABEL } from "@/components/viajes/guia/cats";
import { PlaceRow } from "@/components/viajes/guia/PlaceCard";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { type FoodSection as Section, type Place, type PriceTier, toggleIn } from "@/lib/trip-guide";
import { cn } from "@/rr-design/components/cn";

/**
 * Las zonas en que se agrupa la comida. Lo que importa al buscar dónde comer es
 * dónde te pilla, no el barrio oficial: por eso varias «areas» caen en una zona.
 */
const ZONES: { label: string; areas: string[] }[] = [
  { label: "Casco antiguo este", areas: ["Niederdorf", "Altstadt", "Limmatquai", "Oberdorf"] },
  { label: "Paradeplatz", areas: ["Paradeplatz", "Münsterhof", "Lindenhof", "Rennweg", "City", "Bahnhofstrasse"] },
  { label: "Bellevue y lago", areas: ["Bellevue", "Seefeld"] },
  { label: "Estación", areas: ["HB", "Europaallee"] },
  { label: "Zürich-West", areas: ["Zürich-West", "Kreis 4", "Stauffacher", "Wiedikon"] },
  { label: "Zürichberg", areas: ["Zürichberg"] },
  { label: "Junto al hotel", areas: ["Glattpark"] },
];

export function FoodSection({ places, notes, dishes }: { places: Place[]; notes: string[]; dishes: [string, string][] }) {
  const food = useMemo(() => places.filter((p) => p.food), [places]);
  const [sections, setSections] = useState<Section[]>([]);
  const [prices, setPrices] = useState<PriceTier[]>([]);
  const [zone, setZone] = useState<string | null>(null);
  const [sunday, setSunday] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const shown = food.filter((p) => {
    const f = p.food!;
    if (sections.length > 0 && !sections.includes(f.section)) return false;
    if (prices.length > 0 && !prices.includes(f.tier)) return false;
    if (sunday && !f.sunday) return false;
    if (zone && !ZONES.find((z) => z.label === zone)!.areas.includes(p.area)) return false;
    return true;
  });

  const groups = FOOD_SECTIONS.map((s) => ({ ...s, items: shown.filter((p) => p.food!.section === s.value) })).filter(
    (g) => g.items.length > 0,
  );
  const filtered = sections.length + prices.length > 0 || zone != null || sunday;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
        <FilterRow label="Qué">
          {FOOD_SECTIONS.map((s) => (
            <Pill key={s.value} on={sections.includes(s.value)} onClick={() => setSections((v) => toggleIn(v, s.value))}>
              {s.label}
            </Pill>
          ))}
        </FilterRow>
        <FilterRow label="CHF">
          {([1, 2, 3, 4] as PriceTier[]).map((t) => (
            <Pill key={t} on={prices.includes(t)} onClick={() => setPrices((v) => toggleIn(v, t))}>
              <span className="tabular">{PRICE_LABEL[t]}</span>
            </Pill>
          ))}
          <Pill on={sunday} onClick={() => setSunday((v) => !v)}>
            <CalendarCheck className="size-3.5" /> Abre el domingo
          </Pill>
        </FilterRow>
        <FilterRow label="Dónde">
          {ZONES.map((z) => (
            <Pill key={z.label} on={zone === z.label} onClick={() => setZone(zone === z.label ? null : z.label)}>
              {z.label}
            </Pill>
          ))}
        </FilterRow>
        <div className="flex items-center justify-between gap-2 pt-1">
          <p className="font-mono text-[0.58rem] uppercase tracking-[0.24em] text-muted-foreground">
            <span className="tabular text-foreground">{shown.length}</span> de {food.length} sitios
          </p>
          {filtered ? (
            <button
              type="button"
              onClick={() => {
                setSections([]);
                setPrices([]);
                setZone(null);
                setSunday(false);
              }}
              className="inline-flex items-center gap-1.5 font-mono text-[0.58rem] uppercase tracking-[0.18em] text-muted-foreground outline-none hover:text-accent focus-visible:text-accent"
            >
              <RotateCcw className="size-3" /> Quitar filtros
            </button>
          ) : null}
        </div>
      </div>

      {groups.length === 0 ? (
        <p className="dot-grid rounded-lg border border-border px-5 py-10 text-center font-editorial text-sm text-muted-foreground">
          Ningún sitio cumple todo a la vez. Prueba a quitar la zona o el precio.
        </p>
      ) : (
        groups.map((g) => (
          <section key={g.value} className="flex flex-col gap-3">
            <Eyebrow>{g.label}</Eyebrow>
            <ul className="grid gap-2 lg:grid-cols-2">
              {g.items.map((p) => (
                <PlaceRow
                  key={p.id}
                  place={p}
                  open={open === p.id}
                  onToggle={() => setOpen(open === p.id ? null : p.id)}
                  sub={`${p.area} · ${p.food!.order}`}
                  aside={
                    <span className="flex flex-col items-end gap-0.5">
                      <span className="tabular font-mono text-[0.62rem] text-foreground">{PRICE_LABEL[p.food!.tier]}</span>
                      {!p.food!.sunday ? (
                        <span className="font-mono text-[0.5rem] uppercase tracking-[0.14em] text-warning">dom cerrado</span>
                      ) : p.food!.reserve ? (
                        <span className="font-mono text-[0.5rem] uppercase tracking-[0.14em] text-highlight">reservar</span>
                      ) : null}
                    </span>
                  }
                />
              ))}
            </ul>
          </section>
        ))
      )}

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="relative isolate overflow-hidden rounded-lg border border-border p-5">
          <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.05]" />
          <Eyebrow>
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="size-3" /> La carta, traducida
            </span>
          </Eyebrow>
          <dl className="mt-4 grid gap-3">
            {dishes.map(([name, what]) => (
              <div key={name}>
                <dt className="font-display text-lg leading-none">{name}</dt>
                <dd className="mt-1 font-editorial text-sm leading-relaxed text-muted-foreground">{what}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-col gap-3">
          <Eyebrow>Para no meter la pata</Eyebrow>
          <ul className="flex flex-col gap-2">
            {notes.map((n) => (
              <li key={n} className="rounded-md border border-border bg-surface px-4 py-3 font-editorial text-sm leading-relaxed text-muted-foreground">
                {n}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="w-12 shrink-0 pt-2 font-mono text-[0.55rem] uppercase tracking-[0.24em] text-muted-foreground">{label}</span>
      <div className="scrollbar-none -mr-4 flex min-w-0 flex-1 gap-1.5 overflow-x-auto pr-4 sm:mr-0 sm:flex-wrap sm:overflow-visible sm:pr-0">
        {children}
      </div>
    </div>
  );
}

export function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs outline-none",
        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
        on ? "border-accent bg-accent/15 text-foreground" : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
