"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Euro,
  Gavel,
  ShieldCheck,
  ShoppingCart,
  TrendingUp,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import type { FeedRow } from "@/db/fantasy-queries";
import { ACTIVITY, fantasyEuros } from "@/lib/fantasy";
import { cn } from "@/rr-design/components/cn";

/**
 * El registro de movimientos de la liga.
 *
 * Cada fila es una frase con sujeto, verbo y precio, no una etiqueta de colores:
 * "Boas FC ha pagado la cláusula de Lamine Yamal de rafer98" se lee de un vistazo
 * y no necesita leyenda.
 */

const PER_PAGE = 25;

type Meta = {
  icon: LucideIcon;
  verb: string;
  /** Cómo afecta al dinero de quien protagoniza el evento. */
  flow: "gasto" | "ingreso" | "neutro";
};

const META: Record<number, Meta> = {
  [ACTIVITY.COMPRA]: { icon: ShoppingCart, verb: "compró", flow: "gasto" },
  [ACTIVITY.FICHAJE]: { icon: ShoppingCart, verb: "fichó", flow: "gasto" },
  [ACTIVITY.CLAUSULA]: { icon: Gavel, verb: "clausuló", flow: "gasto" },
  [ACTIVITY.VENTA]: { icon: TrendingUp, verb: "vendió", flow: "ingreso" },
  [ACTIVITY.PREMIO]: { icon: Euro, verb: "ganó por la jornada", flow: "ingreso" },
  [ACTIVITY.BLINDAJE]: { icon: ShieldCheck, verb: "blindó", flow: "neutro" },
  [ACTIVITY.ALTA]: { icon: UserPlus, verb: "entró en la liga", flow: "neutro" },
  [ACTIVITY.ALINEACION]: { icon: ShieldCheck, verb: "alineó mal", flow: "neutro" },
};

export function ActivityFeed({ rows }: { rows: FeedRow[] }) {
  const [page, setPage] = useState(0);

  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  // Si el feed se acorta entre renders, la página actual podría quedar fuera:
  // se acota al derivar en vez de guardarla corregida en estado.
  const current = Math.min(page, pages - 1);
  const shown = useMemo(
    () => rows.slice(current * PER_PAGE, current * PER_PAGE + PER_PAGE),
    [rows, current],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <ul className="divide-y divide-border/60">
          {shown.map((row) => (
            <Row key={row.eventKey} row={row} />
          ))}
        </ul>
      </div>

      {pages > 1 ? (
        <div className="flex items-center justify-between gap-4">
          <p className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
            <span className="tabular">{current * PER_PAGE + 1}</span>–
            <span className="tabular">{current * PER_PAGE + shown.length}</span> de{" "}
            <span className="tabular">{rows.length}</span>
          </p>

          <div className="flex items-center gap-2">
            <PageButton
              onClick={() => setPage(current - 1)}
              disabled={current === 0}
              label="Página anterior"
            >
              <ChevronLeft className="size-3.5" />
            </PageButton>
            <span className="tabular font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
              {current + 1} / {pages}
            </span>
            <PageButton
              onClick={() => setPage(current + 1)}
              disabled={current >= pages - 1}
              label="Página siguiente"
            >
              <ChevronRight className="size-3.5" />
            </PageButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Row({ row }: { row: FeedRow }) {
  const meta = META[row.activityTypeId];
  const Icon = meta?.icon ?? Euro;
  const clausulazo = row.activityTypeId === ACTIVITY.CLAUSULA;

  // En un clausulazo el que paga es el que se lleva al jugador, y el que cobra
  // es el que lo tenía. Se cuenta como una sola línea aunque el juego lo emita
  // en dos eventos: pasó una vez.
  const actor = clausulazo
    ? (row.toName ?? "Alguien")
    : (row.toName ?? row.fromName ?? "Alguien");

  const counterpart =
    row.toName && row.fromName
      ? row.activityTypeId === ACTIVITY.VENTA
        ? row.toName
        : row.fromName
      : null;

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span
        className={cn(
          "grid size-7 shrink-0 place-items-center rounded-md border",
          meta?.flow === "gasto" && "border-danger/30 text-danger",
          meta?.flow === "ingreso" && "border-success/30 text-success",
          (!meta || meta.flow === "neutro") && "border-border text-muted-foreground",
        )}
      >
        <Icon className="size-3.5" />
      </span>

      <span className="min-w-0 flex-1 font-editorial text-sm">
        {clausulazo ? (
          <>
            <span className="text-foreground">{actor}</span>{" "}
            <span className="text-muted-foreground">ha pagado la cláusula de</span>{" "}
            <span className="text-foreground">{row.playerName ?? "un jugador"}</span>
            {row.fromName ? (
              <>
                {" "}
                <span className="text-muted-foreground">de</span>{" "}
                <span className="text-foreground">{row.fromName}</span>
              </>
            ) : null}
          </>
        ) : (
          <>
            <span className="text-foreground">{actor}</span>{" "}
            {/* Un tipo sin mapear no se disfraza de otra cosa: se dice que no se
                sabe qué es, con su número, para poder ir a buscarlo. */}
            <span className="text-muted-foreground">
              {meta?.verb ?? `hizo algo (tipo ${row.activityTypeId})`}
            </span>
            {row.playerName ? (
              <>
                {" "}
                <span className="text-foreground">{row.playerName}</span>
              </>
            ) : null}
            {counterpart ? (
              <>
                {" "}
                <span className="text-muted-foreground">
                  {row.activityTypeId === ACTIVITY.VENTA ? "a" : "de"}
                </span>{" "}
                <span className="text-foreground">{counterpart}</span>
              </>
            ) : null}
          </>
        )}
      </span>

      {row.amount ? (
        <span
          className={cn(
            "tabular shrink-0 font-display text-base leading-none",
            meta?.flow === "gasto" && "text-danger",
            meta?.flow === "ingreso" && "text-success",
          )}
        >
          {meta?.flow === "gasto" ? "−" : "+"}
          {fantasyEuros(row.amount)}
        </span>
      ) : null}

      <time
        dateTime={new Date(row.at * 1000).toISOString()}
        className="tabular w-20 shrink-0 text-right font-mono text-[0.55rem] uppercase tracking-[0.12em] text-muted-foreground"
      >
        {shortDate(row.at)}
      </time>
    </li>
  );
}

function PageButton({
  onClick,
  disabled,
  label,
  children,
}: {
  onClick: () => void;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "grid size-8 place-items-center rounded-md border border-border text-muted-foreground outline-none",
        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        "hover:border-accent/50 hover:text-foreground",
        "focus-visible:ring-2 focus-visible:ring-accent",
        "disabled:pointer-events-none disabled:opacity-35",
      )}
    >
      {children}
    </button>
  );
}

/** "4 ago · 18:35" — fecha y hora, que en un mercado diario la hora importa. */
function shortDate(epochSec: number): string {
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Madrid",
  })
    .format(new Date(epochSec * 1000))
    .replace(",", " ·");
}
