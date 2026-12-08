"use client";

import { Check, Clock, ExternalLink, MapPinned, Navigation, Ticket, TriangleAlert } from "lucide-react";
import { CATS, catColor, PRICE_LABEL } from "@/components/viajes/guia/cats";
import { useGuide } from "@/components/viajes/guia/context";
import type { Place } from "@/lib/trip-guide";
import { cn } from "@/rr-design/components/cn";

/** La ruta en transporte público hasta el sitio, en la app de mapas del móvil. */
export const directionsUrl = (p: Place) =>
  `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}&travelmode=transit`;

/** El punto de color del tipo, con su nombre si cabe. */
export function CatTag({ place, className }: { place: Place; className?: string }) {
  const meta = CATS[place.cat];
  return (
    <span
      style={catColor(place.cat)}
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground",
        className,
      )}
    >
      <span className="size-2 shrink-0 rounded-full bg-[var(--c)]" />
      {meta.label}
      <span className="text-muted-foreground/50">· {place.area}</span>
    </span>
  );
}

/** Cuánto merece pagarlo, en tres muescas. */
export function Worth({ value, full = false }: { value: 1 | 2 | 3; full?: boolean }) {
  const words = { 1: "Solo de paso", 2: "Merece la pena", 3: "Imprescindible" } as const;
  return (
    <span className="inline-flex items-center gap-1.5" title={words[value]}>
      <span className="flex gap-0.5" aria-hidden>
        {[1, 2, 3].map((n) => (
          <span key={n} className={cn("h-1.5 w-3 rounded-full", n <= value ? "bg-accent" : "bg-border")} />
        ))}
      </span>
      <span className={cn("font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground", !full && "sr-only sm:not-sr-only")}>{words[value]}</span>
    </span>
  );
}

/** Marcar como hecho. Una casilla grande: se pulsa con el pulgar y andando. */
export function DoneButton({ id, label, compact = false }: { id: string; label: string; compact?: boolean }) {
  const { isDone, toggle, readOnly } = useGuide();
  const done = isDone(id);

  // Quien mira la guía compartida ve lo que ya está hecho, y nada más: una
  // casilla vacía que no se puede pulsar solo confunde.
  if (readOnly) {
    if (!done) return null;
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-success/60 bg-success/15 font-mono text-[0.6rem] uppercase tracking-[0.16em] text-success",
          compact ? "size-9" : "h-9 px-3",
        )}
      >
        <Check className="size-4" />
        {compact ? <span className="sr-only">Hecho</span> : "Hecho"}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => toggle(id, label)}
      aria-pressed={done}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border font-mono text-[0.6rem] uppercase tracking-[0.16em] outline-none",
        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
        compact ? "size-9" : "h-9 px-3",
        done
          ? "border-success/60 bg-success/15 text-success"
          : "border-border text-muted-foreground hover:border-border-strong hover:text-foreground",
      )}
    >
      <Check className="size-4" />
      {compact ? <span className="sr-only">{done ? "Hecho" : "Marcar como hecho"}</span> : done ? "Hecho" : "Marcar"}
    </button>
  );
}

const action =
  "inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-3 font-mono text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-border-strong hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent";

/** La ficha completa de un sitio: lo que hace falta para decidir e ir. */
export function PlaceCard({ place, onMap = true }: { place: Place; onMap?: boolean }) {
  const { showOnMap } = useGuide();

  return (
    <div className="flex flex-col gap-3">
      <CatTag place={place} />
      <h3 className="font-display text-2xl leading-none sm:text-3xl">{place.name}</h3>

      <dl className="grid gap-1.5 text-sm">
        {place.price ? (
          <Row icon={<Ticket className="size-3.5" />}>
            <span className="text-foreground">{place.price}</span>
          </Row>
        ) : null}
        {place.food ? (
          <Row icon={<Ticket className="size-3.5" />}>
            <span className="tabular text-foreground">CHF {PRICE_LABEL[place.food.tier]}</span>
            <span className="text-muted-foreground"> · plato principal</span>
            {!place.food.sunday ? <span className="text-warning"> · cerrado el domingo</span> : null}
            {place.food.reserve ? <span className="text-highlight"> · reservar</span> : null}
          </Row>
        ) : null}
        {place.hours ? (
          <Row icon={<Clock className="size-3.5" />}>
            <span className="text-muted-foreground">{place.hours}</span>
          </Row>
        ) : null}
      </dl>

      {place.worth ? <Worth value={place.worth} full /> : null}

      {place.food ? (
        <p className="font-editorial text-sm">
          <strong>Qué pedir:</strong> {place.food.order}
        </p>
      ) : null}

      <p className="font-editorial text-sm leading-relaxed text-muted-foreground">{place.blurb}</p>

      {place.tip ? (
        <p className="flex gap-2 rounded-md border border-highlight/25 bg-highlight/[0.06] px-3 py-2 font-editorial text-sm leading-relaxed">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-highlight" />
          <span>{place.tip}</span>
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2 pt-1">
        <DoneButton id={place.id} label={place.name} />
        {onMap ? (
          <button type="button" className={action} onClick={() => showOnMap(place.id)}>
            <MapPinned className="size-3.5" /> En el mapa
          </button>
        ) : null}
        <a className={action} href={directionsUrl(place)} target="_blank" rel="noreferrer">
          <Navigation className="size-3.5" /> Cómo llegar
        </a>
        {place.link ? (
          <a className={action} href={place.link} target="_blank" rel="noreferrer">
            <ExternalLink className="size-3.5" /> Web
          </a>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Una fila de lista que se abre en la ficha completa. Cerrada dice lo justo para
 * decidir desde el móvil: qué es, dónde y cuánto.
 */
export function PlaceRow({
  place,
  sub,
  aside,
  open,
  onToggle,
}: {
  place: Place;
  sub: React.ReactNode;
  aside?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
}) {
  const { isDone } = useGuide();
  const Icon = CATS[place.cat].icon;
  const done = isDone(place.id);

  return (
    <li
      style={catColor(place.cat)}
      className={cn(
        "overflow-hidden rounded-lg border bg-surface transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        open ? "border-[var(--c)]" : "border-border",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-3.5 py-3 text-left outline-none hover:bg-surface-2 focus-visible:bg-surface-2"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-[color-mix(in_oklch,var(--c)_16%,transparent)] text-[var(--c)]">
          {done ? <Check className="size-4 text-success" /> : <Icon className="size-4" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate font-medium", done && "text-muted-foreground line-through")}>{place.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{sub}</span>
        </span>
        {aside ? <span className="shrink-0 text-right">{aside}</span> : null}
      </button>
      {open ? (
        <div className="rise-in border-t border-border bg-bg/30 px-4 py-4">
          <PlaceCard place={place} />
        </div>
      ) : null}
    </li>
  );
}

function Row({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-1 text-muted-foreground/70">{icon}</span>
      <span className="leading-snug">{children}</span>
    </div>
  );
}
