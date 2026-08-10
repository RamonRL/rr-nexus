import { ArrowLeftRight, Gavel, ShoppingBag, TrendingDown, TrendingUp } from "lucide-react";
import type { ChangeRow, ChangesView } from "@/db/fantasy-queries";
import { PositionChip } from "@/components/fantasy/bits";
import { fantasyEuros } from "@/lib/fantasy";
import Link from "next/link";
import { cn } from "@/rr-design/components/cn";

/**
 * Qué ha cambiado desde la captura anterior.
 *
 * Guardar una foto diaria y no compararla nunca sería desperdiciarla: el valor
 * de un archivo está en la diferencia, no en el último estado. Esto contesta a
 * lo único que uno se pregunta al abrir la app por la mañana.
 *
 * Cinco bloques y no una lista larga: cada uno responde a una pregunta distinta,
 * y mezclarlos obligaría a leerlos todos para encontrar el que importa.
 */
export function ChangesDigest({ changes }: { changes: ChangesView }) {
  const blocks = [
    { key: "risers", title: "Más suben", icon: TrendingUp, rows: changes.risers, tone: "success" as const },
    { key: "fallers", title: "Más bajan", icon: TrendingDown, rows: changes.fallers, tone: "danger" as const },
    { key: "clauses", title: "Cláusulas pagadas", icon: Gavel, rows: changes.clauseRaises, tone: "warning" as const },
    { key: "listings", title: "En el mercado del juego", icon: ShoppingBag, rows: changes.newListings, tone: "muted" as const },
    { key: "moves", title: "Cambian de dueño", icon: ArrowLeftRight, rows: changes.moves, tone: "muted" as const },
  ].filter((b) => b.rows.length > 0);

  if (blocks.length === 0) {
    return (
      <p className="font-editorial text-sm text-muted-foreground">
        Nada se movió entre las dos últimas capturas.
      </p>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {blocks.map((block) => {
        const Icon = block.icon;
        return (
          <section
            key={block.key}
            className="flex flex-col gap-3 rounded-lg border border-border bg-surface px-4 py-4"
          >
            <h3 className="flex items-center gap-2 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
              <Icon className="size-3.5" />
              {block.title}
            </h3>
            <ul className="flex flex-col gap-2">
              {block.rows.slice(0, 5).map((row) => (
                <Row key={`${block.key}-${row.playerId}`} row={row} tone={block.tone} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Row({
  row,
  tone,
}: {
  row: ChangeRow;
  tone: "success" | "danger" | "warning" | "muted";
}) {
  return (
    <li className="flex items-center gap-2">
      <PositionChip positionId={row.positionId} />
      <Link
        href={`/fantasy/jugadores/${row.playerId}`}
        className="min-w-0 flex-1 truncate font-editorial text-sm outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
      >
        {row.nickname}
      </Link>
      {row.amount !== 0 ? (
        <span
          className={cn(
            "tabular shrink-0 font-mono text-[0.62rem]",
            tone === "success" && "text-success",
            tone === "danger" && "text-danger",
            tone === "warning" && "text-warning",
            tone === "muted" && "text-muted-foreground",
          )}
        >
          {row.amount > 0 ? "+" : "−"}
          {fantasyEuros(Math.abs(row.amount))}
        </span>
      ) : (
        <span className="shrink-0 truncate font-mono text-[0.55rem] uppercase tracking-[0.12em] text-muted-foreground">
          {row.detail}
        </span>
      )}
    </li>
  );
}
