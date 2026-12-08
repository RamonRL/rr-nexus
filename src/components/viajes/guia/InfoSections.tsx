"use client";

import { ArrowRight, BedDouble, ExternalLink, Lightbulb, Plane } from "lucide-react";
import { useState } from "react";
import { DoneButton } from "@/components/viajes/guia/PlaceCard";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import type { Scenario } from "@/content/viajes/zurich";
import { cn } from "@/rr-design/components/cn";

/** «120,80» → 120.8, para multiplicar por cuatro. */
const chf = (s: string) => Number(s.replace(",", "."));
const fmt = (n: number) => n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function TransportSection({
  scenarios,
  routes,
  fares,
  tips,
  people,
}: {
  scenarios: Scenario[];
  routes: { from: string; to: string; how: string; time: string }[];
  fares: { label: string; z2: string; z3: string; z4: string; all: string }[];
  tips: string[];
  people: number;
}) {
  const [id, setId] = useState(scenarios[0].id);
  const s = scenarios.find((x) => x.id === id)!;
  const cardWins = chf(s.total.card) <= chf(s.total.checkin);

  return (
    <div className="flex flex-col gap-10">
      {/* La recomendación: lo primero que hay que saber, y en grande. */}
      <section className="relative isolate overflow-hidden rounded-lg border border-border px-5 py-6 sm:px-7">
        <div className="spotlight pointer-events-none absolute inset-0 -z-10" />
        <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />

        <div className="inline-flex rounded-full border border-border bg-bg/60 p-1">
          {scenarios.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setId(x.id)}
              aria-pressed={x.id === id}
              className={cn(
                "rounded-full px-3.5 py-1.5 font-mono text-[0.6rem] uppercase tracking-[0.16em] outline-none",
                "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
                x.id === id ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {x.label}
            </button>
          ))}
        </div>

        <p className="mt-5 font-mono text-[0.58rem] uppercase tracking-[0.3em] text-accent">Lo que os conviene</p>
        <h2 key={s.id} className="rise-in mt-2 font-display text-4xl leading-[0.95] sm:text-5xl">
          {s.winner}
        </h2>
        <p className="mt-3 max-w-prose font-editorial text-sm leading-relaxed text-muted-foreground">{s.verdict}</p>

        <div className="mt-6 overflow-hidden rounded-md border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-bg/50 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                <th className="px-3 py-2 text-left font-normal">Por persona, CHF</th>
                <th className={cn("px-3 py-2 text-right font-normal", cardWins && "text-accent")}>Zürich Card</th>
                <th className={cn("px-3 py-2 text-right font-normal", !cardWins && "text-accent")}>Check-in</th>
              </tr>
            </thead>
            <tbody>
              {s.rows.map((r) => (
                <tr key={r.label} className="border-b border-border/60">
                  <td className="px-3 py-2 text-muted-foreground">{r.label}</td>
                  <td className="tabular px-3 py-2 text-right font-mono text-xs">{r.card}</td>
                  <td className="tabular px-3 py-2 text-right font-mono text-xs">{r.checkin}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="px-3 py-3 font-mono text-[0.58rem] uppercase tracking-[0.2em] text-muted-foreground">
                  Total
                </td>
                {[s.total.card, s.total.checkin].map((t, i) => (
                  <td key={i} className="px-3 py-3 text-right">
                    <span className={cn("tabular block font-display text-2xl leading-none", (i === 0) === cardWins && "text-accent")}>
                      {t}
                    </span>
                    <span className="tabular font-mono text-[0.58rem] text-muted-foreground">×{people} = {fmt(chf(t) * people)}</span>
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <ExtLink href="https://www.zuerich.com/en/zurichcard">Zürich Card</ExtLink>
          <ExtLink href="https://www.zvv.ch/en/service/apps/zvv-app.html">App ZVV</ExtLink>
          <ExtLink href="https://www.sbb.ch/en/timetable/mobile-apps/sbb-mobile.html">App SBB</ExtLink>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <Eyebrow>Los trayectos que vais a hacer</Eyebrow>
        <ul className="grid gap-2 sm:grid-cols-2">
          {routes.map((r) => (
            <li key={`${r.from}-${r.to}`} className="rounded-lg border border-border bg-surface px-4 py-3">
              <p className="flex flex-wrap items-center gap-1.5 font-medium">
                {r.from} <ArrowRight className="size-3.5 text-accent" /> {r.to}
              </p>
              <p className="mt-1 font-editorial text-sm text-muted-foreground">{r.how}</p>
              <p className="tabular mt-1.5 font-mono text-[0.6rem] uppercase tracking-[0.16em] text-accent">{r.time}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <Eyebrow>Cómo funciona y qué no hacer</Eyebrow>
        <ol className="flex flex-col gap-2">
          {tips.map((t, i) => (
            <li key={t} className="flex gap-3 rounded-md border border-border px-4 py-3">
              <span className="tabular font-display text-xl leading-none text-accent">{i + 1}</span>
              <span className="font-editorial text-sm leading-relaxed text-muted-foreground">{t}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-3">
        <Eyebrow>Tarifas ZVV desde el 13 de diciembre</Eyebrow>
        <p className="font-editorial text-sm text-muted-foreground">
          Adulto, 2.ª clase, CHF. La ciudad (zona 110) cuenta como dos zonas; el aeropuerto y Glattpark son la 121; Lindt, la
          150; el Uetliberg, la 154 y la 155.
        </p>
        <div className="scrollbar-none -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[30rem] text-sm">
            <thead>
              <tr className="border-b border-border font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                <th className="py-2 pr-3 text-left font-normal">Billete</th>
                <th className="px-3 py-2 text-right font-normal">1–2 zonas</th>
                <th className="px-3 py-2 text-right font-normal">3 zonas</th>
                <th className="px-3 py-2 text-right font-normal">4 zonas</th>
                <th className="py-2 pl-3 text-right font-normal">Todas</th>
              </tr>
            </thead>
            <tbody>
              {fares.map((f) => (
                <tr key={f.label} className="border-b border-border/60">
                  <td className="py-2 pr-3 text-muted-foreground">{f.label}</td>
                  {[f.z2, f.z3, f.z4, f.all].map((v, i) => (
                    <td key={i} className="tabular px-3 py-2 text-right font-mono text-xs last:pr-0">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function PrepSection({
  bookings,
  packing,
  facts,
  trip,
}: {
  bookings: { id: string; what: string; when: string; note: string; link?: string }[];
  packing: { id: string; text: string }[];
  facts: { label: string; value: string }[];
  trip: {
    hotel: string;
    hotelAddress: string;
    outbound: { from: string; to: string; dep: string; arr: string };
    inbound: { from: string; to: string; dep: string; arr: string };
  };
}) {
  return (
    <div className="flex flex-col gap-10">
      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Ida · jue 17", leg: trip.outbound },
          { label: "Vuelta · dom 20", leg: trip.inbound },
        ].map(({ label, leg }) => (
          <div key={label} className="relative isolate overflow-hidden rounded-lg border border-border px-4 py-4">
            <div className="dot-grid pointer-events-none absolute inset-0 -z-10 opacity-30" />
            <p className="flex items-center gap-1.5 font-mono text-[0.55rem] uppercase tracking-[0.24em] text-muted-foreground">
              <Plane className="size-3" /> {label}
            </p>
            <p className="mt-2 flex items-baseline gap-2 font-display text-3xl leading-none">
              {leg.from}
              <ArrowRight className="size-4 self-center text-accent" />
              {leg.to}
            </p>
            <p className="tabular mt-2 font-mono text-xs text-muted-foreground">
              {leg.dep} → {leg.arr}
            </p>
          </div>
        ))}
        <div className="rounded-lg border border-border px-4 py-4">
          <p className="flex items-center gap-1.5 font-mono text-[0.55rem] uppercase tracking-[0.24em] text-muted-foreground">
            <BedDouble className="size-3" /> Hotel
          </p>
          <p className="mt-2 font-medium leading-snug">{trip.hotel}</p>
          <p className="mt-1 font-editorial text-sm text-muted-foreground">{trip.hotelAddress}</p>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <Eyebrow tone="accent">Reservar antes de ir</Eyebrow>
        <ul className="flex flex-col gap-2">
          {bookings.map((b) => (
            <li key={b.id} className="flex items-start gap-3 rounded-lg border border-border bg-surface px-4 py-3">
              <DoneButton id={b.id} label={`Reservado: ${b.what}`} compact />
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-snug">{b.what}</p>
                <p className="tabular mt-0.5 font-mono text-[0.58rem] uppercase tracking-[0.16em] text-accent">{b.when}</p>
                <p className="mt-1 font-editorial text-sm leading-relaxed text-muted-foreground">{b.note}</p>
              </div>
              {b.link ? (
                <a
                  href={b.link}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Abrir ${b.what}`}
                  className="grid size-9 shrink-0 place-items-center rounded-md border border-border text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <ExternalLink className="size-4" />
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <Eyebrow>En la maleta</Eyebrow>
          <ul className="flex flex-col gap-2">
            {packing.map((p) => (
              <li key={p.id} className="flex items-center gap-3 rounded-md border border-border px-3 py-2">
                <DoneButton id={p.id} label={p.text} compact />
                <span className="font-editorial text-sm">{p.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-3">
          <Eyebrow>
            <span className="inline-flex items-center gap-1.5">
              <Lightbulb className="size-3" /> Lo que conviene saber
            </span>
          </Eyebrow>
          <dl className="flex flex-col divide-y divide-border rounded-md border border-border">
            {facts.map((f) => (
              <div key={f.label} className="grid grid-cols-[6.5rem_1fr] gap-3 px-3 py-2.5">
                <dt className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">{f.label}</dt>
                <dd className="font-editorial text-sm leading-relaxed">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </div>
  );
}

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 font-mono text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground outline-none hover:border-border-strong hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
    >
      <ExternalLink className="size-3.5" /> {children}
    </a>
  );
}
