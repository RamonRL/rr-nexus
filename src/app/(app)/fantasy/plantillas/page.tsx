import type { Metadata } from "next";
import { Delta, FantasyEmpty, Money, PlayerCell, TrendArrow } from "@/components/fantasy/bits";
import { ManagerDialog } from "@/components/fantasy/ManagerDialog";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { StatNumber } from "@/components/patterns/StatNumber";
import { getFantasySquads, type SquadView } from "@/db/fantasy-queries";
import { fantasyEuros, formatCountdown, priceTrend } from "@/lib/fantasy";
import { nowSeconds } from "@/lib/today";

export const metadata: Metadata = {
  title: "Fantasy · Plantillas",
  description: "Quién tiene a quién en la liga, con cláusulas y variación de precio.",
};

export default async function FantasyPlantillasPage() {
  const { date, squads } = await getFantasySquads();
  const now = nowSeconds();

  if (squads.length === 0) {
    return (
      <FantasyEmpty title="Sin plantillas">
        Todavía no se ha capturado ninguna plantilla. Cuando corra la captura, aquí
        estará la de cada participante con lo que ha subido o bajado cada jugador.
      </FantasyEmpty>
    );
  }

  const mine = squads.find((s) => s.isMe);
  const others = squads.filter((s) => !s.isMe);

  return (
    <div className="flex flex-col gap-10">
      {mine ? (
        <>
          <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
            <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
            <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
              <StatNumber
                value={fantasyEuros(mine.teamValue)}
                label="Valor de tu plantilla"
                sub={`${mine.players.length} jugadores · ${date ? formatDate(date) : ""}`}
                tone="accent"
                glow
              />
              <StatNumber
                value={fantasyEuros(sumDelta(mine, "deltaDay"))}
                label="Variación de hoy"
                tone={sumDelta(mine, "deltaDay") >= 0 ? "success" : "danger"}
              />
              <StatNumber
                value={fantasyEuros(sumDelta(mine, "deltaWeek"))}
                label="Variación semanal"
                tone={sumDelta(mine, "deltaWeek") >= 0 ? "success" : "danger"}
              />
            </div>
          </section>

          <Squad squad={mine} now={now} />
        </>
      ) : null}

      <section className="flex flex-col gap-6">
        <Eyebrow>El resto de la liga</Eyebrow>
        {others.map((s) => (
          <Squad key={s.teamId} squad={s} now={now} />
        ))}
      </section>
    </div>
  );
}

function sumDelta(squad: SquadView, key: "deltaDay" | "deltaWeek"): number {
  return squad.players.reduce((sum, p) => sum + p[key], 0);
}

/**
 * Una plantilla.
 *
 * Se agrupa por posición porque es como se mira un equipo — primero los
 * porteros, luego la defensa — y no por precio, que sería una lista ordenada
 * pero no un equipo.
 */
function Squad({ squad, now }: { squad: SquadView; now: number }) {
  const day = sumDelta(squad, "deltaDay");

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="font-display text-2xl leading-none">
          <ManagerDialog
            teamId={squad.teamId}
            name={squad.managerName}
            isMe={squad.isMe}
          />
        </h2>
        <p className="flex items-center gap-4">
          <span className="tabular font-mono text-xs text-muted-foreground">
            {fantasyEuros(squad.teamValue)}
          </span>
          <Delta value={day} />
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-2 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                <th scope="col" className="px-4 py-2 text-left">Jugador</th>
                <th scope="col" className="px-3 py-2 text-right">Valor</th>
                <th scope="col" className="px-3 py-2 text-right">Hoy</th>
                <th scope="col" className="px-3 py-2 text-right">7 días</th>
                <th scope="col" className="px-3 py-2 text-center" title="Si hoy se mueve mejor o peor que ayer">
                  Tendencia
                </th>
                <th scope="col" className="px-3 py-2 text-right">Cláusula</th>
                <th scope="col" className="px-3 py-2 text-right">Blindada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {squad.players.map((p) => {
                const locked = p.lockedUntil != null && p.lockedUntil > now;
                return (
                  <tr
                    key={p.playerId}
                    className="transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:bg-surface-2/60"
                  >
                    <td className="max-w-[15rem] px-4 py-2.5">
                      <PlayerCell
                        playerId={p.playerId}
                        nickname={p.nickname}
                        positionId={p.positionId}
                        playerStatus={p.playerStatus}
                      />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Money value={p.marketValue} size="md" />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Delta value={p.deltaDay} />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Delta value={p.deltaWeek} />
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <TrendArrow trend={priceTrend(p.deltaDay, p.deltaPrevDay)} />
                    </td>
                    <td className="tabular px-3 py-2.5 text-right font-mono text-xs text-muted-foreground">
                      {p.buyoutClause ? fantasyEuros(p.buyoutClause) : "—"}
                    </td>
                    <td className="tabular px-3 py-2.5 text-right font-mono text-[0.62rem]">
                      {locked ? (
                        <span className="text-muted-foreground">
                          {formatCountdown(p.lockedUntil! - now)}
                        </span>
                      ) : (
                        <span className={squad.isMe ? "text-warning" : "text-success"}>
                          {squad.isMe ? "expuesto" : "abierta"}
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
    </section>
  );
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long" }).format(
    new Date(`${iso}T12:00:00`),
  );
}
