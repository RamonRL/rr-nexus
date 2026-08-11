"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { BalanceSparkline } from "@/components/fantasy/BalanceSparkline";
import { Delta } from "@/components/fantasy/bits";
import { ManagerDialog } from "@/components/fantasy/ManagerDialog";
import type { LedgerRow } from "@/db/fantasy-queries";
import { fantasyEuros, maxBid, totalEarned, totalSpent } from "@/lib/fantasy";
import { cn } from "@/rr-design/components/cn";

/**
 * La contabilidad de la liga.
 *
 * Es la pantalla que justifica el módulo entero: la app oficial no enseña el
 * dinero de nadie más que el tuyo, y estas cifras están reconstruidas
 * reproduciendo el registro de movimientos.
 *
 * Densa y ordenable por cualquier columna, que es como se lee una tabla de
 * dinero: la pregunta nunca es "cómo va la liga", es "quién tiene más caja" o
 * "quién se ha gastado todo".
 */

type SortKey =
  | "dailyRise"
  | "netWorth"
  | "cash"
  | "teamValue"
  | "spent"
  | "earned"
  | "operations"
  | "maxBid"
  | "name";

const COLUMNS: { key: SortKey; label: string; align: "left" | "right"; help: string }[] = [
  { key: "name", label: "Mánager", align: "left", help: "Nombre del equipo" },
  { key: "cash", label: "Caja", align: "right", help: "Dinero disponible" },
  { key: "teamValue", label: "Plantilla", align: "right", help: "Valor de mercado de sus jugadores" },
  { key: "dailyRise", label: "Subida", align: "right", help: "Lo que ha revalorizado su plantilla hoy" },
  { key: "netWorth", label: "Patrimonio", align: "right", help: "Caja más plantilla" },
  { key: "maxBid", label: "Puja máx.", align: "right", help: "Caja más un quinto del valor de la plantilla" },
  { key: "spent", label: "Gastado", align: "right", help: "Compras, fichajes y cláusulas" },
  { key: "earned", label: "Ingresado", align: "right", help: "Ventas y premios" },
  { key: "operations", label: "Ops", align: "right", help: "Operaciones de compraventa" },
];

function valueOf(m: LedgerRow, key: SortKey): number | string {
  switch (key) {
    case "name":
      return m.managerName;
    case "cash":
      return m.cash;
    case "teamValue":
      return m.teamValue;
    case "dailyRise":
      return m.dailyRise;
    case "netWorth":
      return m.netWorth;
    case "maxBid":
      return maxBid(m);
    case "spent":
      return totalSpent(m);
    case "earned":
      return totalEarned(m);
    case "operations":
      return m.operations;
  }
}

export function ManagerLedger({
  managers,
  myTeamId,
}: {
  managers: LedgerRow[];
  myTeamId: string | null;
}) {
  const [sort, setSort] = useState<SortKey>("netWorth");
  const [desc, setDesc] = useState(true);

  const rows = useMemo(() => {
    const copy = [...managers];
    copy.sort((a, b) => {
      const va = valueOf(a, sort);
      const vb = valueOf(b, sort);
      const cmp =
        typeof va === "string" || typeof vb === "string"
          ? String(va).localeCompare(String(vb), "es")
          : va - vb;
      // Desempate estable por nombre: sin él, dos mánagers con la misma cifra
      // se intercambian de sitio en cada render.
      return (desc ? -cmp : cmp) || a.managerName.localeCompare(b.managerName, "es");
    });
    return copy;
  }, [managers, sort, desc]);

  const toggle = (key: SortKey) => {
    if (key === sort) setDesc((d) => !d);
    else {
      setSort(key);
      // El nombre se lee de la A a la Z; una cifra, de mayor a menor.
      setDesc(key !== "name");
    }
  };

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[58rem] border-collapse">
          <thead>
            <tr className="border-b border-border bg-surface-2">
              <th
                scope="col"
                className="w-8 px-3 py-2 text-right font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground"
              >
                #
              </th>
              {COLUMNS.map((col) => {
                const active = sort === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    title={col.help}
                    aria-sort={active ? (desc ? "descending" : "ascending") : "none"}
                    className={cn(
                      "px-3 py-2",
                      col.align === "right" ? "text-right" : "text-left",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggle(col.key)}
                      className={cn(
                        "inline-flex items-center gap-1 font-mono text-[0.55rem] uppercase tracking-[0.2em] outline-none",
                        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
                        "focus-visible:ring-2 focus-visible:ring-accent",
                        active ? "text-accent" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {col.label}
                      {active ? (
                        desc ? (
                          <ChevronDown className="size-3" />
                        ) : (
                          <ChevronUp className="size-3" />
                        )
                      ) : null}
                    </button>
                  </th>
                );
              })}
              <th
                scope="col"
                className="w-28 px-3 py-2 text-right font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground"
              >
                Evolución
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map((m, i) => {
              const isMe = m.teamId === myTeamId;
              return (
                <tr
                  key={m.teamId}
                  className={cn(
                    "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:bg-surface-2/60",
                    // El equipo propio se marca con un raíl, no con un relleno:
                    // rellenar una fila entera de accent la convertiría en el
                    // elemento más ruidoso de la pantalla sin merecerlo.
                    isMe && "bg-surface-2/40",
                  )}
                >
                  <td className="relative px-3 py-2.5 text-right">
                    {isMe ? (
                      <span
                        aria-hidden
                        className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-accent"
                      />
                    ) : null}
                    <span className="tabular font-display text-base leading-none text-muted-foreground">
                      {i + 1}
                    </span>
                  </td>

                  <td className="max-w-[12rem] px-3 py-2.5">
                    <ManagerDialog
                      teamId={m.teamId}
                      name={m.managerName}
                      isMe={isMe}
                      className="block w-full font-editorial text-sm"
                    />
                  </td>

                  <td className="tabular px-3 py-2.5 text-right font-display text-base leading-none">
                    {fantasyEuros(m.cash)}
                  </td>
                  <td className="tabular px-3 py-2.5 text-right font-mono text-xs text-muted-foreground">
                    {fantasyEuros(m.teamValue)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Delta value={m.dailyRise} />
                  </td>
                  <td className="tabular px-3 py-2.5 text-right font-display text-base leading-none">
                    {fantasyEuros(m.netWorth)}
                  </td>
                  <td className="tabular px-3 py-2.5 text-right font-mono text-xs text-muted-foreground">
                    {fantasyEuros(maxBid(m))}
                  </td>
                  <td className="tabular px-3 py-2.5 text-right font-mono text-xs">
                    {totalSpent(m) > 0 ? (
                      <span className="text-danger">−{fantasyEuros(totalSpent(m))}</span>
                    ) : (
                      <span className="text-muted-foreground/50">—</span>
                    )}
                  </td>
                  <td className="tabular px-3 py-2.5 text-right font-mono text-xs">
                    {totalEarned(m) > 0 ? (
                      <span className="text-success">+{fantasyEuros(totalEarned(m))}</span>
                    ) : (
                      <span className="text-muted-foreground/50">—</span>
                    )}
                  </td>
                  <td className="tabular px-3 py-2.5 text-right font-mono text-xs text-muted-foreground">
                    {m.operations || "—"}
                  </td>

                  <td className="px-3 py-2 text-right">
                    <BalanceSparkline
                      history={m.history}
                      initialBudget={m.initialBudget}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
