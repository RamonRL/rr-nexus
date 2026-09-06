"use client";

import { useEffect, useMemo, useOptimistic, useState, useTransition } from "react";
import { Check, ExternalLink, Map, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { toggleTripItemDoneAction } from "@/app/(app)/viajes/actions";
import { IslandMap, mapPoints } from "@/components/viajes/IslandMap";
import { ItemForm } from "@/components/viajes/ItemForm";
import { IDEA_ORDER, kindMeta } from "@/components/viajes/kinds";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { StatNumber } from "@/components/patterns/StatNumber";
import {
  dayLabel,
  isIdea,
  itinerary,
  matchesTripItem,
  nextUp,
  summarize,
  type TripItem,
  type TripKind,
  tripDays,
} from "@/lib/trips";
import { cn } from "@/rr-design/components/cn";

/**
 * El tablero de un viaje: el itinerario y las ideas.
 *
 * Son las dos mitades de planear. Abajo se juntan candidatos —playas,
 * restaurantes, sitios— y arriba se reparten por días. Ponerle fecha a una idea
 * la mueve de una mitad a la otra sin copiar nada, porque es la misma fila.
 */

type Tab = "itinerario" | "ideas";

export function TripBoard({
  tripId,
  items,
  startDate,
  endDate,
  today,
  now,
}: {
  tripId: number;
  items: TripItem[];
  startDate: string | null;
  endDate: string | null;
  /** Del servidor: el reloj no se lee dentro del render. */
  today: string;
  now: string;
}) {
  const [tab, setTab] = useState<Tab>("itinerario");
  const [query, setQuery] = useState("");
  // Lo que hay bajo el cursor y lo que se ha dejado clavado. Lo clavado gana:
  // si has clicado algo, mover el ratón por la lista no te lo quita.
  const [hovered, setHovered] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const [showMap, setShowMap] = useState(true);
  const [editing, setEditing] = useState<number | null>(null);
  const [adding, setAdding] = useState<{ date?: string; kind?: TripKind } | null>(null);
  const [, startTransition] = useTransition();

  const [done, setDone] = useOptimistic(
    new Set(items.filter((i) => i.done).map((i) => i.id)),
    (current: Set<number>, change: { id: number; done: boolean }) => {
      const next = new Set(current);
      if (change.done) next.add(change.id);
      else next.delete(change.id);
      return next;
    },
  );

  const days = useMemo(() => tripDays(startDate, endDate, items), [startDate, endDate, items]);
  const plan = useMemo(() => itinerary(items, days), [items, days]);
  const totals = useMemo(() => summarize(items, days), [items, days]);
  const next = useMemo(() => nextUp(items, { date: today, time: now }), [items, today, now]);

  const ideas = useMemo(
    () => items.filter((i) => isIdea(i) && matchesTripItem(i, query)),
    [items, query],
  );

  const ideasByKind = useMemo(
    () =>
      IDEA_ORDER.map((kind) => ({
        kind,
        items: ideas.filter((i) => i.kind === kind),
      })).filter((g) => g.items.length > 0),
    [ideas],
  );

  const points = useMemo(() => mapPoints(items), [items]);
  const activeId = pinned ?? hovered;

  /** Clicar un punto lleva a su tarjeta, aunque viva en la otra pestaña. */
  function pick(id: number) {
    setPinned(id);
    const item = items.find((i) => i.id === id);
    if (item) setTab(isIdea(item) ? "ideas" : "itinerario");
  }

  useEffect(() => {
    if (pinned == null) return;

    const card = document.querySelector(`[data-item-id="${pinned}"]`);
    card?.scrollIntoView({
      block: "nearest",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPinned(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pinned]);

  function toggleDone(item: TripItem) {
    const nextDone = !done.has(item.id);
    startTransition(async () => {
      setDone({ id: item.id, done: nextDone });
      const result = await toggleTripItemDoneAction({ id: item.id, done: nextDone });
      if (!result.ok) toast.error(result.error ?? "No se ha podido guardar.");
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
        <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
        <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
          <StatNumber
            value={totals.days}
            label="Días"
            sub={startDate && endDate ? `${startDate} → ${endDate}` : "sin fechas aún"}
            tone="accent"
            glow
          />
          <StatNumber value={totals.planned} label="En el itinerario" sub={`${totals.booked} reservado${totals.booked === 1 ? "" : "s"}`} />
          <StatNumber value={totals.ideas} label="Ideas" sub="sin día todavía" />
        </div>

        {next ? (
          <p className="mt-6 border-t border-border pt-5 font-editorial text-sm text-muted-foreground">
            Lo siguiente:{" "}
            <strong className="text-foreground">{next.item.title}</strong>
            {next.when ? ` a las ${next.when}` : ""} · {dayLabel(next.date, today).toLowerCase()}
          </p>
        ) : null}
      </section>

      {/* Solo en PC: la gracia del mapa es señalar con el cursor, y en un
          móvil se comería media pantalla sin dar nada a cambio. */}
      {points.length > 0 ? (
        <section className="hidden flex-col gap-3 md:flex">
          <div className="flex items-baseline justify-between gap-4">
            <Eyebrow>La isla</Eyebrow>
            <button
              type="button"
              onClick={() => setShowMap(!showMap)}
              className="inline-flex items-center gap-1.5 font-mono text-[0.55rem] uppercase tracking-[0.16em] text-muted-foreground outline-none transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Map className="size-3" />
              {showMap ? "Ocultar mapa" : "Ver mapa"}
            </button>
          </div>

          {showMap ? (
            <IslandMap points={points} activeId={activeId} onHover={setHovered} onPick={pick} />
          ) : null}
        </section>
      ) : null}

      <div className="-mx-1 overflow-x-auto">
        <div className="flex min-w-max gap-1 border-b border-border px-1">
          {(["itinerario", "ideas"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              aria-current={tab === t ? "page" : undefined}
              className={cn(
                "-mb-px shrink-0 border-b-2 px-3 py-2.5 outline-none",
                "font-mono text-[0.62rem] uppercase tracking-[0.18em]",
                "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
                "focus-visible:ring-2 focus-visible:ring-accent",
                tab === t
                  ? "border-accent text-accent"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t === "itinerario" ? `Itinerario · ${totals.planned}` : `Ideas · ${totals.ideas}`}
            </button>
          ))}
        </div>
      </div>

      {tab === "itinerario" ? (
        <div className="flex flex-col gap-8">
          {days.length === 0 ? (
            <p className="font-editorial text-sm text-muted-foreground">
              Todavía no hay días. Ponle fecha a una idea y aparecerá aquí.
            </p>
          ) : (
            plan.map((day) => (
              <section key={day.date} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <Eyebrow tone={day.date === today ? "accent" : "muted"}>
                    {dayLabel(day.date, today)}
                  </Eyebrow>
                  <span className="tabular font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground/70">
                    {day.date}
                  </span>
                </div>

                <div className="flex flex-col gap-2 border-l border-border pl-4">
                  {day.items.map((item) =>
                    editing === item.id ? (
                      <ItemForm
                        key={item.id}
                        tripId={tripId}
                        item={item}
                        onDone={() => setEditing(null)}
                      />
                    ) : (
                      <Row
                        key={item.id}
                        item={item}
                        done={done.has(item.id)}
                        active={activeId === item.id}
                        onHover={setHovered}
                        onEdit={() => setEditing(item.id)}
                        onToggle={() => toggleDone(item)}
                      />
                    ),
                  )}

                  {adding?.date === day.date ? (
                    <ItemForm
                      tripId={tripId}
                      defaultDate={day.date}
                      onDone={() => setAdding(null)}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAdding({ date: day.date })}
                      className={cn(
                        "inline-flex w-fit items-center gap-1.5 rounded-md border border-dashed border-border px-3 py-1.5",
                        "font-mono text-[0.55rem] uppercase tracking-[0.16em] text-muted-foreground outline-none",
                        "transition-colors duration-150 hover:border-accent/50 hover:text-foreground",
                        "focus-visible:ring-2 focus-visible:ring-accent",
                      )}
                    >
                      <Plus className="size-3" />
                      Añadir a este día
                    </button>
                  )}
                </div>
              </section>
            ))
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative flex flex-1 items-center">
              <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground/60" />
              <span className="sr-only">Buscar una idea</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar entre las ideas"
                className={cn(
                  "w-full rounded-md border border-border bg-surface py-2.5 pl-10 pr-3",
                  "font-editorial text-sm text-foreground outline-none",
                  "placeholder:text-muted-foreground/50 focus:border-accent/60",
                )}
              />
            </label>

            {adding && !adding.date ? null : (
              <button
                type="button"
                onClick={() => setAdding({})}
                className={cn(
                  "inline-flex items-center gap-2 rounded-md border border-border px-3.5 py-2",
                  "font-mono text-[0.58rem] uppercase tracking-[0.18em] text-muted-foreground outline-none",
                  "transition-colors duration-150 hover:border-accent/50 hover:text-foreground",
                  "focus-visible:ring-2 focus-visible:ring-accent",
                )}
              >
                <Plus className="size-3.5" />
                Añadir idea
              </button>
            )}
          </div>

          {adding && !adding.date ? (
            <ItemForm tripId={tripId} onDone={() => setAdding(null)} />
          ) : null}

          {ideasByKind.length === 0 ? (
            <p className="font-editorial text-sm text-muted-foreground">
              Ninguna idea suelta. Todo lo que hay está ya en el itinerario.
            </p>
          ) : (
            ideasByKind.map((group) => {
              const meta = kindMeta(group.kind);
              return (
                <section key={group.kind} className="flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <meta.icon className={cn("size-4", meta.className)} />
                    <Eyebrow>
                      {meta.plural} · {group.items.length}
                    </Eyebrow>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {group.items.map((item) =>
                      editing === item.id ? (
                        <div key={item.id} className="sm:col-span-2">
                          <ItemForm
                            tripId={tripId}
                            item={item}
                            onDone={() => setEditing(null)}
                          />
                        </div>
                      ) : (
                        <IdeaCard
                          key={item.id}
                          item={item}
                          active={activeId === item.id}
                          onHover={setHovered}
                          onEdit={() => setEditing(item.id)}
                        />
                      ),
                    )}
                  </div>
                </section>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

/** Una línea del itinerario: hora a la izquierda, lo demás a la derecha. */
function Row({
  item,
  done,
  active,
  onHover,
  onEdit,
  onToggle,
}: {
  item: TripItem;
  done: boolean;
  active: boolean;
  onHover: (id: number | null) => void;
  onEdit: () => void;
  onToggle: () => void;
}) {
  const meta = kindMeta(item.kind);
  return (
    <div
      data-item-id={item.id}
      onPointerEnter={() => onHover(item.id)}
      onPointerLeave={() => onHover(null)}
      className={cn(
        "group flex items-start gap-3 rounded-md border bg-surface p-3",
        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        active ? "border-accent/60" : "border-border",
        done && "opacity-50",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={done}
        aria-label={done ? `Desmarcar ${item.title}` : `Marcar ${item.title} como hecho`}
        className={cn(
          "mt-0.5 grid size-5 shrink-0 place-items-center rounded border outline-none",
          "transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-accent",
          done ? "border-accent bg-accent/20 text-accent" : "border-border hover:border-accent/50",
        )}
      >
        {done ? <Check className="size-3" strokeWidth={3} /> : null}
      </button>

      <span className="tabular w-12 shrink-0 pt-0.5 font-mono text-[0.62rem] text-muted-foreground">
        {item.startsAt ?? "—"}
      </span>

      <button
        type="button"
        onClick={onEdit}
        className="min-w-0 flex-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <span className="flex flex-wrap items-baseline gap-x-2">
          <meta.icon className={cn("size-3.5 shrink-0", meta.className)} />
          <span className={cn("font-editorial text-sm text-foreground", done && "line-through")}>
            {item.title}
          </span>
          {item.area ? (
            <span className="font-mono text-[0.5rem] uppercase tracking-[0.16em] text-muted-foreground/70">
              {item.area}
            </span>
          ) : null}
          {item.booked ? (
            <span className="rounded-sm border border-success/40 px-1 py-px font-mono text-[0.45rem] uppercase tracking-[0.12em] text-success">
              {item.reference ?? "reservado"}
            </span>
          ) : null}
        </span>
        {item.notes ? (
          <span className="mt-1 block font-editorial text-xs text-muted-foreground">
            {item.notes}
          </span>
        ) : null}
      </button>

      {item.link ? (
        <a
          href={item.link}
          target="_blank"
          rel="noreferrer"
          aria-label={`Abrir el enlace de ${item.title}`}
          className="mt-0.5 shrink-0 text-muted-foreground/50 outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ExternalLink className="size-3.5" />
        </a>
      ) : null}
    </div>
  );
}

/** Una idea suelta: se pulsa para abrirla y ponerle día. */
function IdeaCard({
  item,
  active,
  onHover,
  onEdit,
}: {
  item: TripItem;
  active: boolean;
  onHover: (id: number | null) => void;
  onEdit: () => void;
}) {
  return (
    <button
      type="button"
      data-item-id={item.id}
      onClick={onEdit}
      onPointerEnter={() => onHover(item.id)}
      onPointerLeave={() => onHover(null)}
      onFocus={() => onHover(item.id)}
      onBlur={() => onHover(null)}
      className={cn(
        "flex flex-col items-start gap-1 rounded-lg border bg-surface p-3 text-left outline-none",
        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        active ? "border-accent/60" : "border-border",
        "hover:border-accent/50 focus-visible:ring-2 focus-visible:ring-accent",
      )}
    >
      <span className="flex w-full items-baseline justify-between gap-2">
        <span className="font-editorial text-sm text-foreground">{item.title}</span>
        {item.area ? (
          <span className="shrink-0 font-mono text-[0.5rem] uppercase tracking-[0.16em] text-muted-foreground/70">
            {item.area}
          </span>
        ) : null}
      </span>
      {item.notes ? (
        <span className="font-editorial text-xs leading-relaxed text-muted-foreground">
          {item.notes}
        </span>
      ) : null}
    </button>
  );
}
