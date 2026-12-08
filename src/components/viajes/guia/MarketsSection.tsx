"use client";

import { Info } from "lucide-react";
import { useState } from "react";
import { DAY_LABEL } from "@/components/viajes/guia/cats";
import { useGuide } from "@/components/viajes/guia/context";
import { PlaceCard, PlaceRow, Worth } from "@/components/viajes/guia/PlaceCard";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { type DayKey, formatSpan, hourOf, isOpenAt, type Place, type PlaceCat } from "@/lib/trip-guide";
import { cn } from "@/rr-design/components/cn";

const DAYS: DayKey[] = ["jue", "vie", "sab", "dom"];

export function MarketsSection({
  ids,
  notes,
  today,
  now,
}: {
  ids: string[];
  notes: string[];
  today: DayKey | null;
  now: string;
}) {
  const { place } = useGuide();
  const [open, setOpen] = useState<string | null>(null);
  const markets = ids.map((id) => place(id)!);

  return (
    <div className="flex flex-col gap-6">
      <ul className="grid gap-3 lg:grid-cols-2">
        {markets.map((m) => {
          const hours = m.open;
          const live = today ? isOpenAt(m.open, today, hourOf(now)) : false;
          return (
            <li
              key={m.id}
              className={cn(
                "relative isolate flex flex-col gap-3 overflow-hidden rounded-lg border bg-surface p-4",
                live ? "border-success/50" : "border-border",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[0.55rem] uppercase tracking-[0.22em] text-muted-foreground">
                    {m.area}
                    {m.tier === "esencial" ? <span className="text-accent"> · en el plan</span> : null}
                  </p>
                  <h3 className="mt-1 font-display text-2xl leading-none">{m.name}</h3>
                </div>
                {live ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-success/40 bg-success/10 px-2.5 py-1 font-mono text-[0.55rem] uppercase tracking-[0.18em] text-success">
                    <span className="live-glow size-1.5 rounded-full bg-success" /> Abierto
                  </span>
                ) : null}
              </div>

              {hours ? (
                <div className="grid grid-cols-4 gap-1.5">
                  {DAYS.map((d) => (
                    <div
                      key={d}
                      className={cn(
                        "flex flex-col gap-0.5 rounded-md border px-2 py-1.5",
                        d === today ? "border-accent/60 bg-accent/10" : "border-border bg-bg/40",
                        (m.days ?? []).includes(d) && d !== today && "border-border-strong",
                      )}
                    >
                      <span className="font-mono text-[0.5rem] uppercase tracking-[0.2em] text-muted-foreground">
                        {DAY_LABEL[d]}
                        {(m.days ?? []).includes(d) ? <span className="text-accent"> ●</span> : null}
                      </span>
                      <span className="tabular font-mono text-[0.62rem] leading-tight">{formatSpan(hours[d]).replace("–", "–​")}</span>
                    </div>
                  ))}
                </div>
              ) : m.hours ? (
                <p className="font-mono text-[0.62rem] leading-relaxed text-muted-foreground">{m.hours}</p>
              ) : null}

              <p className="font-editorial text-sm leading-relaxed text-muted-foreground">{m.blurb}</p>

              <button
                type="button"
                onClick={() => setOpen(open === m.id ? null : m.id)}
                aria-expanded={open === m.id}
                className="self-start font-mono text-[0.58rem] uppercase tracking-[0.18em] text-accent outline-none hover:underline focus-visible:underline"
              >
                {open === m.id ? "Menos" : "Ficha, horarios y cómo llegar"}
              </button>
              {open === m.id ? (
                <div className="rise-in rounded-md border border-border bg-bg/40 p-4">
                  <PlaceCard place={m} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <ul className="flex flex-col gap-2">
        {notes.map((n) => (
          <li key={n} className="flex gap-2.5 rounded-md border border-border px-4 py-3 font-editorial text-sm leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-accent" />
            {n}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Los extras, en el orden de lo que os tira: vistas y relax delante. */
const EXTRA_GROUPS: { title: string; note: string; cats: PlaceCat[] }[] = [
  { title: "Vistas y paseos", note: "Gratis o casi: para cualquier hueco con buena luz.", cats: ["mirador"] },
  { title: "Relax y experiencias", note: "Agua caliente, hielo, música y fondue con ruedas.", cats: ["experiencia"] },
  { title: "Excursiones", note: "El Rin y Stein am Rhein ya tienen su plan B montado el sábado.", cats: ["excursion"] },
  { title: "Museos", note: "Casi todos gratis con la Zürich Card.", cats: ["museo"] },
  { title: "Más mercadillos", note: "Si os quedáis con ganas de más vino caliente.", cats: ["mercadillo"] },
];

export function ExtrasSection({ places }: { places: Place[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const extras = places.filter((p) => p.tier === "extra" && !p.food);

  return (
    <div className="flex flex-col gap-8">
      {EXTRA_GROUPS.map((g) => {
        const items = extras
          .filter((p) => g.cats.includes(p.cat))
          .sort((a, b) => (b.worth ?? 0) - (a.worth ?? 0));
        if (items.length === 0) return null;
        return (
          <section key={g.title} className="flex flex-col gap-3">
            <div>
              <Eyebrow>{g.title}</Eyebrow>
              <p className="mt-1.5 font-editorial text-sm text-muted-foreground">{g.note}</p>
            </div>
            <ul className="grid gap-2 lg:grid-cols-2">
              {items.map((p) => (
                <PlaceRow
                  key={p.id}
                  place={p}
                  open={open === p.id}
                  onToggle={() => setOpen(open === p.id ? null : p.id)}
                  sub={p.price ?? p.area}
                  aside={p.worth ? <Worth value={p.worth} /> : null}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
