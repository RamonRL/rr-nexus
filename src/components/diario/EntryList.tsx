"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { EntryCard } from "@/components/diario/EntryCard";
import { KINDS, type ModuleOption } from "@/components/diario/kinds";
import type { JournalEntry } from "@/db/journal-queries";
import { matches } from "@/lib/journal";
import { cn } from "@/rr-design/components/cn";

/**
 * El historial: buscar y releer.
 *
 * Todo el filtrado ocurre en el cliente sobre lo que ya trajo el servidor. Un
 * diario personal son unos cientos de filas, y un viaje al servidor por tecla
 * pulsada sería mucho más código para una lista más lenta.
 *
 * `useDeferredValue` mantiene el campo fluido mientras la lista recalcula, que
 * es el mismo patrón del catálogo de jugadores.
 *
 * ponytail: escaneo lineal por tecla; si algún día son miles de entradas, FTS5.
 */
const PAGE = 25;

export function EntryList({
  entries,
  today,
  modules,
}: {
  entries: JournalEntry[];
  today: string;
  modules: ModuleOption[];
}) {
  const [query, setQuery] = useState("");
  const [kinds, setKinds] = useState<string[]>([]);
  const [module, setModule] = useState("");
  const [year, setYear] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const deferred = useDeferredValue(query);

  const years = useMemo(
    () => [...new Set(entries.map((e) => e.date.slice(0, 4)))].sort().reverse(),
    [entries],
  );

  const shown = useMemo(() => {
    return entries.filter(
      (e) =>
        matches(e, deferred) &&
        (kinds.length === 0 || kinds.includes(e.kind)) &&
        (module === "" || e.module === module) &&
        (year === "" || e.date.startsWith(year)),
    );
  }, [entries, deferred, kinds, module, year]);

  const toggleKind = (value: string) =>
    setKinds((k) =>
      k.includes(value) ? k.filter((x) => x !== value) : [...k, value],
    );

  // Agrupado por día: la fecha se escribe una vez y no en cada entrada.
  const days = useMemo(() => {
    const out: { date: string; items: JournalEntry[] }[] = [];
    for (const entry of shown.slice(0, limit)) {
      const last = out.at(-1);
      if (last && last.date === entry.date) last.items.push(entry);
      else out.push({ date: entry.date, items: [entry] });
    }
    return out;
  }, [shown, limit]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <label className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground/60" />
          <span className="sr-only">Buscar en el diario</span>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="Buscar en todo lo escrito"
            className={cn(
              "w-full rounded-md border border-border bg-surface py-2.5 pl-10 pr-3",
              "font-editorial text-sm text-foreground outline-none",
              "placeholder:text-muted-foreground/50 focus:border-accent/60",
            )}
          />
        </label>

        <div className="flex flex-wrap items-center gap-1.5">
          {KINDS.map((k) => (
            <Chip
              key={k.value}
              active={kinds.includes(k.value)}
              onClick={() => toggleKind(k.value)}
            >
              {k.label}
            </Chip>
          ))}

          <span className="mx-1 h-4 w-px bg-border" />

          <select
            value={module}
            onChange={(e) => setModule(e.target.value)}
            aria-label="Filtrar por módulo"
            className="rounded-full border border-border bg-surface px-2.5 py-1 font-mono text-[0.55rem] uppercase tracking-[0.14em] text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <option value="">todos los módulos</option>
            {modules.map((m) => (
              <option key={m.href} value={m.href}>
                {m.label}
              </option>
            ))}
          </select>

          {years.length > 1 ? (
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              aria-label="Filtrar por año"
              className="rounded-full border border-border bg-surface px-2.5 py-1 font-mono text-[0.55rem] uppercase tracking-[0.14em] text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <option value="">todos los años</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="font-editorial text-sm text-muted-foreground">
          Nada casa con eso. Prueba con menos filtros o con otra palabra.
        </p>
      ) : (
        <div className="flex flex-col gap-8">
          {days.map((day) => (
            <section key={day.date} className="flex flex-col gap-4">
              <h2 className="tabular font-mono text-[0.55rem] uppercase tracking-[0.24em] text-muted-foreground/70">
                {day.date}
              </h2>
              <div className="flex flex-col gap-7">
                {day.items.map((entry) => (
                  <EntryCard
                    key={entry.id}
                    entry={entry}
                    today={today}
                    modules={modules}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
        <span className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
          {shown.length === entries.length
            ? `${entries.length} ${entries.length === 1 ? "entrada" : "entradas"}`
            : `${shown.length} de ${entries.length}`}
        </span>
        {limit < shown.length ? (
          <button
            type="button"
            onClick={() => setLimit((l) => l + PAGE * 2)}
            className="rounded-md border border-border px-3 py-1.5 font-mono text-[0.55rem] uppercase tracking-[0.16em] text-muted-foreground outline-none transition-colors duration-150 hover:border-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
          >
            Ver más
          </button>
        ) : null}
      </div>
    </div>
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
