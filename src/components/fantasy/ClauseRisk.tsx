import { ShieldAlert } from "lucide-react";
import { Money, PlayerCell } from "@/components/fantasy/bits";
import type { RiskView } from "@/db/fantasy-queries";
import { fantasyEuros, formatCountdown } from "@/lib/fantasy";
import { cn } from "@/rr-design/components/cn";

/**
 * Quién puede llevarse a tus jugadores.
 *
 * Es la mitad defensiva del módulo y la única pantalla que ningún otro
 * participante puede tener: cruza la cláusula de cada jugador tuyo con la caja
 * de cada rival, y esa caja no la publica la app — está reconstruida del libro
 * mayor.
 *
 * Se ordena por número de amenazas y no por precio: lo que asusta no es tener
 * una cláusula barata, es que haya cuatro personas que puedan pagarla.
 */
export function ClauseRisk({ risk, now }: { risk: RiskView; now: number }) {
  if (risk.players.length === 0) {
    return (
      <p className="font-editorial text-sm text-muted-foreground">
        Todavía no hay foto de tu plantilla con la que calcular el riesgo.
      </p>
    );
  }

  const exposed = risk.players.filter((p) => p.threats.length > 0);

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-3xl font-editorial text-sm text-muted-foreground">
        {exposed.length === 0 ? (
          <>
            Ahora mismo <strong className="text-foreground">nadie</strong> tiene caja
            suficiente para pagar ninguna de tus cláusulas.
          </>
        ) : (
          <>
            <strong className="text-foreground">{exposed.length}</strong> de tus{" "}
            {risk.players.length} jugadores tienen la cláusula al alcance de algún rival
            {risk.richestRival ? (
              <>
                {" "}
                — el que más caja tiene es{" "}
                <strong className="text-foreground">{risk.richestRival.name}</strong>, con{" "}
                <span className="tabular">{fantasyEuros(risk.richestRival.cash)}</span>
              </>
            ) : null}
            .
          </>
        )}
      </p>

      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[42rem] border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-2 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                <th scope="col" className="px-4 py-2 text-left">Jugador</th>
                <th scope="col" className="px-3 py-2 text-right">Cláusula</th>
                <th scope="col" className="px-3 py-2 text-right">Vale</th>
                <th scope="col" className="px-3 py-2 text-right">Blindada</th>
                <th scope="col" className="px-3 py-2 text-left">Quién puede pagarla</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {risk.players.map((p) => {
                // El peligro real es cláusula abierta y alguien con dinero.
                const danger = p.unlocked && p.threats.length > 0;
                return (
                  <tr
                    key={p.playerId}
                    className={cn(
                      "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:bg-surface-2/60",
                      p.threats.length === 0 && "opacity-45",
                    )}
                  >
                    <td className="relative max-w-[15rem] px-4 py-2.5">
                      {danger ? (
                        <span
                          aria-hidden
                          className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-danger"
                        />
                      ) : null}
                      <PlayerCell
                        playerId={p.playerId}
                        nickname={p.nickname}
                        positionId={p.positionId}
                      />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Money value={p.buyoutClause} size="md" />
                    </td>
                    <td className="tabular px-3 py-2.5 text-right font-mono text-xs text-muted-foreground">
                      {p.marketValue ? fantasyEuros(p.marketValue) : "—"}
                    </td>
                    <td className="tabular px-3 py-2.5 text-right font-mono text-[0.62rem]">
                      {p.unlocked ? (
                        <span className="inline-flex items-center gap-1 text-warning">
                          <ShieldAlert className="size-3" />
                          expuesto
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          {formatCountdown((p.lockedUntil ?? now) - now)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-editorial text-xs">
                      {p.threats.length === 0 ? (
                        <span className="text-muted-foreground/50">nadie llega</span>
                      ) : (
                        <span className={danger ? "text-danger" : "text-muted-foreground"}>
                          {p.threats.join(", ")}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
