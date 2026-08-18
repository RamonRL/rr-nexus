"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Clock } from "lucide-react";
import { Biddable, Delta, Money, PlayerCell, TrendArrow } from "@/components/fantasy/bits";
import type { MarketRow } from "@/db/fantasy-queries";
import { formatCountdown, priceTrend } from "@/lib/fantasy";
import { cn } from "@/rr-design/components/cn";

/**
 * El mercado del día.
 *
 * La cifra que manda es **la puja mínima**, que es el valor de mercado de hoy:
 * el juego no acepta ofertas por debajo. Por eso no se pinta lo que se pidió al
 * publicar al jugador — si ha subido desde entonces, esa cifra ya no sirve para
 * decidir y solo induce a error.
 *
 * De ahí que no haya columna de prima ni de chollos: con la puja anclada al
 * valor, nadie compra por debajo de lo que algo vale.
 */

type SortKey = "value" | "deltaDay" | "ppm" | "deltaWeek" | "expiresAt" | "biddable" | "trend";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "deltaDay", label: "Sube hoy" },
  { key: "value", label: "Puja mínima" },
  { key: "ppm", label: "Puntos por millón" },
  { key: "deltaWeek", label: "Subida semanal" },
  { key: "expiresAt", label: "Cierra antes" },
  { key: "biddable", label: "A mi alcance" },
  { key: "trend", label: "Al alza" },
];

const POSITIONS = [
  { id: 1, label: "POR" },
  { id: 2, label: "DEF" },
  { id: 3, label: "MED" },
  { id: 4, label: "DEL" },
  { id: 5, label: "ENT" },
];

export function MarketBoard({ rows, nowSec }: { rows: MarketRow[]; nowSec: number }) {
  const [sort, setSort] = useState<SortKey>("deltaDay");
  const [positions, setPositions] = useState<number[]>([]);
  /**
   * Arranca activado: el escaparate que importa a diario es el del propio
   * juego —los que no tienen dueño— y lo que un rival ponga en venta es otra
   * decisión, con su negociación detrás. Se desactiva con un toque.
   */
  const [onlyFromGame, setOnlyFromGame] = useState(true);

  const shown = useMemo(() => {
    let list = rows;
    if (positions.length) list = list.filter((r) => positions.includes(r.positionId));
    // Sin vendedor = lo vende el juego, no un mánager.
    if (onlyFromGame) list = list.filter((r) => r.sellerName == null);

    return [...list].sort((a, b) => {
      switch (sort) {
        case "deltaDay":
          return b.deltaDay - a.deltaDay;
        case "value":
          return b.marketValue - a.marketValue;
        case "ppm":
          return b.ppm - a.ppm;
        case "deltaWeek":
          return b.deltaWeek - a.deltaWeek;
        case "expiresAt":
          return (a.expiresAt ?? Infinity) - (b.expiresAt ?? Infinity);
        case "biddable":
          // Lo que ya alcanzas primero, y entre lo que no, lo más cerca.
          return a.mustSell - b.mustSell;
        case "trend":
          // Cuánto ha mejorado respecto a ayer: la aceleración del precio.
          return b.deltaDay - b.deltaPrevDay - (a.deltaDay - a.deltaPrevDay);
      }
    });
  }, [rows, sort, positions, onlyFromGame]);

  const togglePosition = (id: number) =>
    setPositions((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div className="flex flex-col gap-4">
      {/* Los filtros van en una fila sobre la tabla, no en una barra lateral:
          son cinco y caben. */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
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
          <Chip active={onlyFromGame} onClick={() => setOnlyFromGame((v) => !v)}>
            Del juego
          </Chip>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[68rem] border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-2 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                <th scope="col" className="px-4 py-2 text-left">Jugador</th>
                <th scope="col" className="px-3 py-2 text-right" title="Valor de mercado de hoy: el juego no acepta pujas por debajo">
                  Puja mín.
                </th>
                <th scope="col" className="px-3 py-2 text-center" title="Si tu puja máxima llega, o lo que tendrías que vender antes">
                  Pujable
                </th>
                <th scope="col" className="px-3 py-2 text-right">Subida</th>
                <th scope="col" className="px-3 py-2 text-center" title="Si hoy se mueve mejor o peor que ayer">
                  Tendencia
                </th>
                <th scope="col" className="px-3 py-2 text-right">7 días</th>
                <th
                  scope="col"
                  className="px-3 py-2 text-center"
                  title="Quién más va a por él. Se borra al cerrar el mercado, así que solo se ve hoy"
                >
                  Pujas
                </th>
                <th scope="col" className="px-3 py-2 text-right" title="Puntos de esta temporada">
                  Pts
                </th>
                <th
                  scope="col"
                  className="px-3 py-2 text-right"
                  title="Puntos de esta temporada por millón de valor"
                >
                  Pts/M
                </th>
                <th scope="col" className="px-3 py-2 text-left">Vende</th>
                <th scope="col" className="px-3 py-2 text-right">Cierra</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {shown.map((r) => (
                  <tr
                    key={r.playerId}
                    className="transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:bg-surface-2/60"
                  >
                    <td className="max-w-[16rem] px-4 py-2.5">
                      <PlayerCell
                        playerId={r.playerId}
                        nickname={r.nickname}
                        positionId={r.positionId}
                        playerStatus={r.playerStatus}
                      />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Money value={r.marketValue} size="md" />
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <Biddable mustSell={r.mustSell} />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Delta value={r.deltaDay} />
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <TrendArrow trend={priceTrend(r.deltaDay, r.deltaPrevDay)} />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Delta value={r.deltaWeek} />
                    </td>
                    {/* La demanda es el único dato del mercado que no se puede
                        recuperar después: si nadie la mira hoy, se pierde. */}
                    <td className="px-3 py-2.5 text-center">
                      <Demand bids={r.bids} before={r.bidsBefore} days={r.daysListed} />
                    </td>
                    {/* Los de esta temporada, y en gris los de la pasada mientras
                        no haya jugado: la primera semana de liga no hay nada que
                        enseñar y el dato viejo sigue diciendo algo. */}
                    <td className="tabular px-3 py-2.5 text-right font-mono text-xs">
                      {r.points > 0 ? (
                        <span className="text-foreground">
                          {r.points}
                          {r.form > 0 ? (
                            <span className="ml-1 text-[0.6rem] text-accent">+{r.form}</span>
                          ) : null}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/50">
                          {r.lastSeasonPoints != null ? `${r.lastSeasonPoints}·24` : "—"}
                        </span>
                      )}
                    </td>
                    <td className="tabular px-3 py-2.5 text-right font-mono text-xs text-muted-foreground">
                      {r.ppm > 0 ? r.ppm.toFixed(1) : "—"}
                    </td>
                    <td className="px-3 py-2.5 font-editorial text-xs text-muted-foreground">
                      {r.sellerName ?? <span className="text-muted-foreground/60">el juego</span>}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span className="tabular inline-flex items-center gap-1 font-mono text-[0.62rem] text-muted-foreground">
                        <Clock className="size-3" />
                        {r.expiresAt ? formatCountdown(r.expiresAt - nowSec) : "—"}
                      </span>
                    </td>
                  </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="font-editorial text-sm text-muted-foreground">
          Ningún jugador del mercado cumple ese filtro.
        </p>
      ) : (
        <p className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
          {shown.length} de {rows.length} en venta
        </p>
      )}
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
          : "border-border text-muted-foreground hover:border-border hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

/**
 * La demanda de un jugador del mercado.
 *
 * Tres cifras en una celda porque las tres se leen juntas: cuántos van a por él
 * hoy, si son más que ayer y cuántos días lleva expuesto. Un jugador con cuatro
 * pujas el tercer día seguido es el que va a pegar el salto de precio; uno con
 * cuatro pujas el primer día puede ser una casualidad.
 *
 * El acento se enciende solo cuando hay competencia de verdad: sin pujas, la
 * celda tiene que desaparecer de la vista.
 */
function Demand({
  bids,
  before,
  days,
}: {
  bids: number | null;
  before: number | null;
  days: number;
}) {
  if (bids == null || bids === 0) {
    return <span className="font-mono text-[0.6rem] text-muted-foreground/40">—</span>;
  }

  const growing = before != null && bids > before;

  return (
    <span className="inline-flex items-baseline gap-1">
      <span
        className={cn(
          "tabular font-display text-base leading-none",
          growing ? "text-accent" : "text-foreground",
        )}
      >
        {bids}
      </span>
      {growing ? (
        <ArrowUpRight className="size-3 shrink-0 self-center text-accent" strokeWidth={2.5} />
      ) : null}
      {days > 1 ? (
        <span className="font-mono text-[0.5rem] uppercase tracking-[0.12em] text-muted-foreground">
          {days} d
        </span>
      ) : null}
    </span>
  );
}
