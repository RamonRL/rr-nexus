"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Delta, Money, PlayerCell } from "@/components/fantasy/bits";
import type { CatalogRow } from "@/db/fantasy-queries";
import { cn } from "@/rr-design/components/cn";

/**
 * El catálogo entero de LaLiga: casi setecientos jugadores.
 *
 * Se filtra en el cliente porque ya están todos aquí y una ida al servidor por
 * cada letra tecleada sería más lenta y peor. `useDeferredValue` mantiene el
 * campo de búsqueda fluido mientras la lista se recalcula.
 */

type SortKey = "marketValue" | "deltaDay" | "deltaWeek" | "ppm" | "points";
type Owner = "todos" | "libres" | "propiedad";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "marketValue", label: "Precio" },
  { key: "deltaDay", label: "Sube hoy" },
  { key: "deltaWeek", label: "Sube semana" },
  { key: "ppm", label: "Puntos por millón" },
  { key: "points", label: "Puntos" },
];

const POSITIONS = [
  { id: 1, label: "POR" },
  { id: 2, label: "DEF" },
  { id: 3, label: "MED" },
  { id: 4, label: "DEL" },
  { id: 5, label: "ENT" },
];

/** Sin acentos y en minúsculas: buscar "iñigo" debe encontrar "Iñigo". */
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function PlayerCatalog({ rows }: { rows: CatalogRow[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("marketValue");
  const [positions, setPositions] = useState<number[]>([]);
  const [owner, setOwner] = useState<Owner>("todos");
  const [limit, setLimit] = useState(50);

  const deferred = useDeferredValue(query);

  const shown = useMemo(() => {
    const q = normalize(deferred.trim());
    let list = rows;

    if (q) list = list.filter((r) => normalize(r.nickname).includes(q));
    if (positions.length) list = list.filter((r) => positions.includes(r.positionId));
    if (owner === "libres") list = list.filter((r) => r.ownerName == null);
    if (owner === "propiedad") list = list.filter((r) => r.ownerName != null);

    return [...list].sort((a, b) => {
      switch (sort) {
        case "marketValue":
          return b.marketValue - a.marketValue;
        case "deltaDay":
          return b.deltaDay - a.deltaDay;
        case "deltaWeek":
          return b.deltaWeek - a.deltaWeek;
        case "ppm":
          return b.ppm - a.ppm;
        case "points":
          // Los de esta temporada; los de la pasada solo desempatan mientras la
          // liga no haya jugado nada.
          return b.points - a.points || (b.lastSeasonPoints ?? 0) - (a.lastSeasonPoints ?? 0);
      }
    });
  }, [rows, deferred, sort, positions, owner]);

  const togglePosition = (id: number) =>
    setPositions((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label className="relative flex min-w-56 flex-1 items-center">
          <Search className="pointer-events-none absolute left-3 size-3.5 text-muted-foreground" />
          <span className="sr-only">Buscar jugador</span>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(50);
            }}
            placeholder="Buscar jugador"
            className={cn(
              "w-full rounded-md border border-border bg-surface py-2 pl-9 pr-3",
              "font-editorial text-sm outline-none placeholder:text-muted-foreground/70",
              "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
              "focus-visible:border-accent/50 focus-visible:ring-2 focus-visible:ring-accent",
            )}
          />
        </label>

        <div className="flex flex-wrap items-center gap-1">
          {POSITIONS.map((p) => (
            <Chip
              key={p.id}
              active={positions.includes(p.id)}
              onClick={() => togglePosition(p.id)}
            >
              {p.label}
            </Chip>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(["todos", "libres", "propiedad"] as Owner[]).map((o) => (
            <Chip key={o} active={owner === o} onClick={() => setOwner(o)}>
              {o === "propiedad" ? "con dueño" : o}
            </Chip>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <span className="mr-1 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
          Ordenar
        </span>
        {SORTS.map((s) => (
          <Chip key={s.key} active={sort === s.key} onClick={() => setSort(s.key)}>
            {s.label}
          </Chip>
        ))}
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[50rem] border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-2 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                <th scope="col" className="px-4 py-2 text-left">Jugador</th>
                <th scope="col" className="px-3 py-2 text-right">Valor</th>
                <th scope="col" className="px-3 py-2 text-right">Hoy</th>
                <th scope="col" className="px-3 py-2 text-right">7 días</th>
                <th scope="col" className="px-3 py-2 text-right" title="Puntos de esta temporada">
                  Pts
                </th>
                <th
                  scope="col"
                  className="px-3 py-2 text-right"
                  title="Puntos en las tres últimas jornadas"
                >
                  Forma
                </th>
                <th
                  scope="col"
                  className="px-3 py-2 text-right"
                  title="Puntos de esta temporada por millón de valor"
                >
                  Pts/M
                </th>
                <th scope="col" className="px-3 py-2 text-left">Dueño</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {shown.slice(0, limit).map((r) => (
                <tr
                  key={r.playerId}
                  className="transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:bg-surface-2/60"
                >
                  <td className="max-w-[16rem] px-4 py-2.5">
                    <span className="flex items-center gap-2">
                      <PlayerCell
                        playerId={r.playerId}
                        nickname={r.nickname}
                        positionId={r.positionId}
                        playerStatus={r.playerStatus}
                      />
                      {r.onSale ? (
                        <span className="shrink-0 rounded-sm border border-accent/40 px-1 py-px font-mono text-[0.45rem] uppercase tracking-[0.1em] text-accent">
                          en venta
                        </span>
                      ) : null}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Money value={r.marketValue} size="md" />
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Delta value={r.deltaDay} />
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Delta value={r.deltaWeek} />
                  </td>
                  {/* De esta temporada. Los de la pasada se quedan de reserva
                      para las primeras jornadas, y en gris: no son lo que rinde
                      ahora. */}
                  <td className="tabular px-3 py-2.5 text-right font-mono text-xs">
                    {r.points > 0 ? (
                      <span className="text-foreground">{r.points}</span>
                    ) : (
                      <span className="text-muted-foreground/50">
                        {r.lastSeasonPoints != null ? `${r.lastSeasonPoints}·24` : "—"}
                      </span>
                    )}
                  </td>
                  <td className="tabular px-3 py-2.5 text-right font-mono text-xs">
                    {r.form > 0 ? (
                      <span className="text-accent">{r.form}</span>
                    ) : (
                      <span className="text-muted-foreground/40">—</span>
                    )}
                  </td>
                  <td className="tabular px-3 py-2.5 text-right font-mono text-xs text-muted-foreground">
                    {r.ppm > 0 ? r.ppm.toFixed(1) : "—"}
                  </td>
                  <td className="px-3 py-2.5 font-editorial text-xs">
                    {r.ownerName ? (
                      <span className="text-muted-foreground">{r.ownerName}</span>
                    ) : (
                      <span className="text-muted-foreground/50">libre</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <p className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
          {shown.length === rows.length
            ? `${rows.length} jugadores`
            : `${shown.length} de ${rows.length}`}
        </p>
        {shown.length > limit ? (
          <button
            type="button"
            onClick={() => setLimit((l) => l + 100)}
            className={cn(
              "rounded-md border border-border px-3 py-1.5 font-mono text-[0.55rem] uppercase tracking-[0.2em] outline-none",
              "text-muted-foreground transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
              "hover:border-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent",
            )}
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
        "rounded-full border px-2.5 py-1 font-mono text-[0.55rem] uppercase tracking-[0.15em] outline-none",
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
