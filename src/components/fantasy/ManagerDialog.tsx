"use client";

import { useEffect, useState, useTransition } from "react";
import { Gavel, TrendingUp } from "lucide-react";
import { managerProfileAction } from "@/app/(app)/fantasy/actions";
import { BrandLoader } from "@/components/BrandLoader";
import { ActivityFeed } from "@/components/fantasy/ActivityFeed";
import { Delta, Money, PlayerCell, TrendArrow } from "@/components/fantasy/bits";
import { PriceChart } from "@/components/fantasy/PriceChart";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ManagerProfile } from "@/db/fantasy-queries";
import {
  fantasyEuros,
  formatCountdown,
  maxBid,
  priceTrend,
  totalEarned,
  totalSpent,
} from "@/lib/fantasy";
import { nowSeconds } from "@/lib/today";
import { cn } from "@/rr-design/components/cn";

/**
 * La ficha de un participante de la liga.
 *
 * Es la contraparte de la ficha de jugador: si se puede pinchar a un jugador
 * para ver su histórico, tiene que poderse pinchar a un mánager para ver el
 * suyo. Y aquí hay más que contar, porque de un rival se sabe todo lo que la
 * app oficial no enseña — su caja reconstruida, lo que ha gastado, lo que ha
 * cobrado y qué cláusulas ha pagado por reforzar.
 *
 * Los datos se piden **al abrir** y no antes: son ocho mánagers y traer la
 * plantilla y el historial de todos por si acaso multiplicaría el peso de la
 * portada. Mientras llegan, se enseña la misma marca de carga que el resto de
 * la app.
 */
export function ManagerDialog({
  teamId,
  name,
  isMe = false,
  className,
}: {
  teamId: string;
  name: string;
  isMe?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState<ManagerProfile | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!open || profile) return;
    start(async () => {
      setProfile(await managerProfileAction(teamId));
    });
  }, [open, profile, teamId, start]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "truncate text-left outline-none",
          "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
          "hover:text-accent focus-visible:ring-2 focus-visible:ring-accent",
          isMe && "text-accent",
          className,
        )}
      >
        {name}
      </button>

      {open ? (
        <DialogContent size="xl" aria-describedby={undefined}>
          {pending || !profile ? (
            <div className="grid min-h-64 place-items-center">
              <BrandLoader variant="overlay" />
            </div>
          ) : (
            <Profile profile={profile} />
          )}
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function Profile({ profile }: { profile: ManagerProfile }) {
  const { manager: m, squad, moves, clauseRaises, series, seriesKind } = profile;
  const now = nowSeconds();
  const raisesTotal = clauseRaises.reduce((s, r) => s + r.cost, 0);

  return (
    <div className="flex flex-col gap-8">
      {/* Cabecera: el nombre y la única cifra que manda. */}
      <header>
        <p className="font-mono text-[0.55rem] uppercase tracking-[0.28em] text-accent">
          {m.position != null ? `${m.position}º de la liga` : "Participante"}
        </p>
        <DialogTitle className="mt-1.5 text-3xl">{m.managerName}</DialogTitle>
        <DialogDescription className="sr-only">
          Resumen de la temporada de {m.managerName}.
        </DialogDescription>

        <div className="mt-5 flex flex-wrap items-end gap-x-10 gap-y-4">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-[0.5rem] uppercase tracking-[0.24em] text-muted-foreground">
              Patrimonio
            </span>
            <span className="tabular glow-accent font-display text-4xl leading-none text-accent">
              {fantasyEuros(m.netWorth)}
            </span>
            <span className="mt-0.5 flex items-center gap-2 font-editorial text-xs text-muted-foreground">
              Hoy <Delta value={m.dailyRise} showZero />
            </span>
          </div>
          <Figure label="Puntos" value={String(m.points ?? 0)} />
          <Figure
            label="Caja"
            value={fantasyEuros(m.cash)}
            tone={m.cash < 0 ? "danger" : "default"}
            note={m.cash < 0 ? "en negativo" : undefined}
          />
          <Figure
            label="Plantilla"
            value={fantasyEuros(m.teamValue)}
            note={`${m.squadSize} jugadores`}
          />
          <Figure label="Puja máxima" value={fantasyEuros(maxBid(m))} />
        </div>
      </header>

      {/* Los cubos del libro mayor, en una rejilla propia: son de otro orden
          que las cifras de arriba y mezclarlos las aplanaría. */}
      <dl className="grid grid-cols-2 gap-x-8 gap-y-4 border-y border-border/70 py-5 sm:grid-cols-4">
        <Figure
          label="Gastado"
          value={totalSpent(m) > 0 ? `−${fantasyEuros(totalSpent(m))}` : "—"}
          tone={totalSpent(m) > 0 ? "danger" : "default"}
          note={
            m.spent.clausula > 0
              ? `${fantasyEuros(m.spent.clausula)} en cláusulas`
              : undefined
          }
        />
        <Figure
          label="Ingresado"
          value={totalEarned(m) > 0 ? `+${fantasyEuros(totalEarned(m))}` : "—"}
          tone={totalEarned(m) > 0 ? "success" : "default"}
          note={m.earned.premio > 0 ? `${fantasyEuros(m.earned.premio)} en premios` : undefined}
        />
        <Figure label="Operaciones" value={String(m.operations)} note="compras y ventas" />
        <Figure
          label="Refuerzos"
          value={raisesTotal > 0 ? `−${fantasyEuros(raisesTotal)}` : "—"}
          note={
            raisesTotal > 0
              ? `${clauseRaises.length} cláusula${clauseRaises.length === 1 ? "" : "s"}`
              : "ninguno pagado"
          }
        />
      </dl>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Eyebrow>Evolución {seriesKind === "patrimonio" ? "del patrimonio" : "de la caja"}</Eyebrow>
          {seriesKind === "caja" ? (
            // Se dice qué serie es en vez de hacer pasar una por la otra: el
            // patrimonio sale de las fotos diarias y aún no hay suficientes.
            <p className="font-editorial text-xs text-muted-foreground">
              El patrimonio necesita más días de foto; por ahora, la caja
            </p>
          ) : null}
        </div>
        <div className="rounded-lg border border-border bg-surface p-4">
          <PriceChart
            label={seriesKind}
            series={series.map((p) => ({ date: p.date, marketValue: p.value }))}
          />
        </div>
      </section>

      {moves.length > 0 ? (
        <section className="flex flex-col gap-3">
          <Eyebrow>Sus movimientos · {moves.length}</Eyebrow>
          <ActivityFeed rows={moves} />
        </section>
      ) : null}

      {clauseRaises.length > 0 ? (
        <section className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <Gavel className="size-3.5 text-warning" />
            <Eyebrow>Cláusulas que ha reforzado</Eyebrow>
          </div>
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <ul className="divide-y divide-border/60">
              {clauseRaises.map((r) => (
                <li
                  key={`${r.date}-${r.playerId}`}
                  className="flex items-center gap-3 px-4 py-2.5"
                >
                  <PlayerCell
                    playerId={r.playerId}
                    nickname={r.nickname}
                    positionId={r.positionId}
                    className="flex-1"
                  />
                  <span className="tabular shrink-0 font-mono text-[0.62rem] text-muted-foreground">
                    subió {fantasyEuros(r.manualRise)}
                  </span>
                  <span className="tabular shrink-0 font-display text-base leading-none text-danger">
                    −{fantasyEuros(r.cost)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-2.5">
          <TrendingUp className="size-3.5 text-muted-foreground" />
          <Eyebrow>Su plantilla · {squad.length}</Eyebrow>
        </div>
        {squad.length === 0 ? (
          <p className="font-editorial text-sm text-muted-foreground">
            Todavía no se ha capturado su plantilla.
          </p>
        ) : (
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] border-collapse">
                <thead>
                  <tr className="border-b border-border bg-surface-2 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                    <th scope="col" className="px-4 py-2 text-left">Jugador</th>
                    <th scope="col" className="px-3 py-2 text-right">Valor</th>
                    <th scope="col" className="px-3 py-2 text-right">Hoy</th>
                    <th scope="col" className="px-3 py-2 text-center">Tend.</th>
                    <th scope="col" className="px-3 py-2 text-right">Cláusula</th>
                    <th scope="col" className="px-3 py-2 text-right">Se abre</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {squad.map((p) => {
                    const locked = p.lockedUntil != null && p.lockedUntil > now;
                    return (
                      <tr key={p.playerId}>
                        <td className="max-w-[13rem] px-4 py-2">
                          <PlayerCell
                            playerId={p.playerId}
                            nickname={p.nickname}
                            positionId={p.positionId}
                            playerStatus={p.playerStatus}
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Money value={p.marketValue} size="md" />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Delta value={p.deltaDay} />
                        </td>
                        <td className="px-3 py-2 text-center">
                          <TrendArrow trend={priceTrend(p.deltaDay, p.deltaPrevDay)} />
                        </td>
                        <td className="tabular px-3 py-2 text-right font-mono text-xs text-muted-foreground">
                          {p.buyoutClause ? fantasyEuros(p.buyoutClause) : "—"}
                        </td>
                        <td className="tabular px-3 py-2 text-right font-mono text-[0.62rem]">
                          {locked ? (
                            <span className="text-muted-foreground">
                              {formatCountdown(p.lockedUntil! - now)}
                            </span>
                          ) : (
                            <span className="text-success">abierta</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function Figure({
  label,
  value,
  note,
  tone = "default",
}: {
  label: string;
  value: string;
  note?: string;
  tone?: "default" | "danger" | "success";
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="font-mono text-[0.5rem] uppercase tracking-[0.24em] text-muted-foreground">
        {label}
      </dt>
      <dd
        className={cn(
          "tabular font-display text-xl leading-none",
          tone === "danger" && "text-danger",
          tone === "success" && "text-success",
        )}
      >
        {value}
      </dd>
      {note ? (
        <span className="font-editorial text-[0.68rem] text-muted-foreground">{note}</span>
      ) : null}
    </div>
  );
}
