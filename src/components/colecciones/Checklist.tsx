"use client";

import { useDeferredValue, useMemo, useOptimistic, useState, useTransition } from "react";
import { Check, ClipboardCopy, Search } from "lucide-react";
import { toast } from "sonner";
import { toggleStickerAction } from "@/app/(app)/colecciones/actions";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ProgressMeter } from "@/components/patterns/ProgressMeter";
import { StatNumber } from "@/components/patterns/StatNumber";
import {
  type Item,
  matchesItem,
  missingText,
  overall,
  sectionProgress,
} from "@/lib/collections";
import { cn } from "@/rr-design/components/cn";

/**
 * La checklist del álbum.
 *
 * Está pensada para usarse con el sobre recién abierto en la mano: la celda es
 * un botón grande con el número, un toque marca y otro desmarca. Todo el
 * filtrado ocurre aquí con lo que ya trajo el servidor — quinientos cromos son
 * nada para el navegador y un viaje por tecla los haría lentos.
 *
 * El marcado es optimista: la celda cambia en el gesto y la escritura va detrás.
 * Es una casilla, no dinero; si algo falla, el peor caso es que vuelva a su
 * sitio en la siguiente carga.
 */

type State = "todos" | "faltan" | "tengo";

export function Checklist({ items, owned: initialOwned }: { items: Item[]; owned: number[] }) {
  const [pending, startTransition] = useTransition();
  const [owned, setOwned] = useOptimistic(
    new Set(initialOwned),
    (current: Set<number>, change: { id: number; owned: boolean }) => {
      const next = new Set(current);
      if (change.owned) next.add(change.id);
      else next.delete(change.id);
      return next;
    },
  );

  const [query, setQuery] = useState("");
  const [state, setState] = useState<State>("todos");
  const [section, setSection] = useState("");
  const [edition, setEdition] = useState("");
  const deferred = useDeferredValue(query);

  const progress = useMemo(() => sectionProgress(items, owned), [items, owned]);
  const totals = useMemo(() => overall(items, owned), [items, owned]);
  const editions = useMemo(
    () => [...new Set(items.map((i) => i.edition))].sort(),
    [items],
  );

  const shown = useMemo(
    () =>
      items.filter(
        (i) =>
          matchesItem(i, deferred) &&
          (section === "" || i.section === section) &&
          (edition === "" || i.edition === edition) &&
          (state === "todos" ||
            (state === "tengo" ? owned.has(i.id) : !owned.has(i.id))),
      ),
    [items, deferred, section, edition, state, owned],
  );

  // Agrupado por sección conservando el orden del álbum.
  const groups = useMemo(() => {
    const out: { section: string; items: Item[] }[] = [];
    for (const item of shown) {
      const last = out.at(-1);
      if (last && last.section === item.section) last.items.push(item);
      else out.push({ section: item.section, items: [item] });
    }
    return out;
  }, [shown]);

  function toggle(item: Item) {
    const next = !owned.has(item.id);
    startTransition(async () => {
      setOwned({ id: item.id, owned: next });
      const result = await toggleStickerAction({ itemId: item.id, owned: next });
      if (!result.ok) toast.error(result.error ?? "No se ha podido guardar.");
    });
  }

  async function copyMissing() {
    const text = missingText(items, owned);
    if (text === "") {
      toast.success("No te falta ninguno.");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Copiados los ${totals.missing} que te faltan`);
    } catch {
      toast.error("El navegador no ha dejado copiar.");
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
        <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
        <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
          <StatNumber
            value={`${totals.pct}%`}
            label="Completado"
            sub={`${totals.have} de ${totals.total} cromos`}
            tone="accent"
            glow={totals.have > 0}
          />
          <StatNumber
            value={totals.missing}
            label="Te faltan"
            sub={totals.missing === 0 ? "álbum lleno" : "para acabarlo"}
          />
          <StatNumber
            value={`${totals.sectionsComplete}/${totals.sectionsTotal}`}
            label="Secciones completas"
            sub="equipos y especiales"
          />
        </div>

        <div className="mt-6 border-t border-border pt-5">
          <button
            type="button"
            onClick={copyMissing}
            className={cn(
              "inline-flex items-center gap-2 rounded-md border border-border px-3.5 py-2",
              "font-mono text-[0.58rem] uppercase tracking-[0.18em] text-muted-foreground outline-none",
              "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
              "hover:border-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent",
            )}
          >
            <ClipboardCopy className="size-3.5" />
            Copiar los que me faltan
          </button>
        </div>
      </section>

      <div className="flex flex-col gap-3">
        <label className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground/60" />
          <span className="sr-only">Buscar un cromo</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por número, jugador o equipo"
            className={cn(
              "w-full rounded-md border border-border bg-surface py-2.5 pl-10 pr-3",
              "font-editorial text-sm text-foreground outline-none",
              "placeholder:text-muted-foreground/50 focus:border-accent/60",
            )}
          />
        </label>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["todos", "faltan", "tengo"] as const).map((s) => (
            <Chip key={s} active={state === s} onClick={() => setState(s)}>
              {s === "todos" ? "Todos" : s === "faltan" ? "Me faltan" : "Los tengo"}
            </Chip>
          ))}

          <span className="mx-1 h-4 w-px bg-border" />

          <select
            value={section}
            onChange={(e) => setSection(e.target.value)}
            aria-label="Filtrar por equipo o sección"
            className="max-w-[14rem] rounded-full border border-border bg-surface px-2.5 py-1 font-mono text-[0.55rem] uppercase tracking-[0.14em] text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <option value="">todas las secciones</option>
            {progress.map((s) => (
              <option key={s.section} value={s.section}>
                {s.section} · {s.have}/{s.total}
              </option>
            ))}
          </select>

          {editions.length > 1 ? (
            <select
              value={edition}
              onChange={(e) => setEdition(e.target.value)}
              aria-label="Filtrar por edición"
              className="rounded-full border border-border bg-surface px-2.5 py-1 font-mono text-[0.55rem] uppercase tracking-[0.14em] text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <option value="">todas las ediciones</option>
              {editions.map((e) => (
                <option key={e} value={e}>
                  {e === "base" ? "edición base" : `${e} edición`}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      {groups.length === 0 ? (
        <p className="font-editorial text-sm text-muted-foreground">
          Ningún cromo cumple ese filtro.
        </p>
      ) : (
        <div className="flex flex-col gap-8">
          {groups.map((group) => {
            const p = progress.find((s) => s.section === group.section);
            return (
              <section key={group.section} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <Eyebrow tone={p?.complete ? "accent" : "muted"}>{group.section}</Eyebrow>
                  {p ? (
                    <span className="tabular font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground">
                      {p.have}/{p.total}
                      {p.complete ? " · completo" : ""}
                    </span>
                  ) : null}
                </div>

                {p ? <ProgressMeter done={p.have} total={p.total} /> : null}

                {/* Rejilla de celdas grandes: esto se toca con el pulgar, con el
                    sobre abierto en la otra mano. */}
                <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-1.5">
                  {group.items.map((item) => (
                    <Sticker
                      key={item.id}
                      item={item}
                      owned={owned.has(item.id)}
                      disabled={pending}
                      onToggle={() => toggle(item)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <p className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
        {shown.length === items.length
          ? `${items.length} cromos`
          : `${shown.length} de ${items.length}`}
      </p>
    </div>
  );
}

function Sticker({
  item,
  owned,
  disabled,
  onToggle,
}: {
  item: Item;
  owned: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={owned}
      aria-label={`${item.code}${item.name ? ` · ${item.name}` : ""}`}
      title={item.name ?? undefined}
      className={cn(
        "flex min-h-[3.5rem] flex-col items-start justify-center gap-0.5 rounded-md border px-2 py-1.5 text-left outline-none",
        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        "focus-visible:ring-2 focus-visible:ring-accent",
        owned
          ? "border-accent/60 bg-accent/10"
          : "border-border bg-surface hover:border-accent/40",
      )}
    >
      <span className="flex w-full items-center justify-between gap-1">
        <span
          className={cn(
            "tabular font-display text-lg leading-none",
            owned ? "text-accent" : "text-foreground",
          )}
        >
          {item.code}
        </span>
        {owned ? <Check className="size-3.5 shrink-0 text-accent" strokeWidth={3} /> : null}
      </span>
      <span
        className={cn(
          "w-full truncate font-editorial text-[0.65rem] leading-tight",
          owned ? "text-muted-foreground" : "text-muted-foreground/70",
        )}
      >
        {item.name ?? "—"}
      </span>
    </button>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-2.5 py-1 font-mono text-[0.55rem] uppercase tracking-[0.14em] outline-none",
        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        "focus-visible:ring-2 focus-visible:ring-accent",
        active
          ? "border-accent/60 bg-accent/10 text-accent"
          : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
