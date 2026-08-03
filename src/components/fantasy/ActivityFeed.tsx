import {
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
 * "Boas FC clausuló a Lamine Yamal por 129,1 M a rafer98" se lee de un vistazo y
 * no necesita leyenda.
 */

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
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <ul className="divide-y divide-border/60">
        {rows.map((row) => {
          const meta = META[row.activityTypeId];
          const Icon = meta?.icon ?? Euro;
          // Un tipo sin mapear no se disfraza de otra cosa: se dice que no se
          // sabe qué es, con su número, para poder ir a buscarlo.
          const verb = meta?.verb ?? `hizo algo (tipo ${row.activityTypeId})`;
          const actor = row.toName ?? row.fromName ?? "Alguien";
          const counterpart =
            row.toName && row.fromName
              ? row.activityTypeId === ACTIVITY.VENTA
                ? row.toName
                : row.fromName
              : null;

          return (
            <li key={row.eventKey} className="flex items-center gap-3 px-4 py-3">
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
                <span className="text-foreground">{actor}</span>{" "}
                <span className="text-muted-foreground">{verb}</span>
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
        })}
      </ul>
    </div>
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
