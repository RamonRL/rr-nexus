import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Delta, PositionChip } from "@/components/fantasy/bits";
import { PriceChart } from "@/components/fantasy/PriceChart";
import { PriceMoves } from "@/components/fantasy/PriceMoves";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { StatNumber } from "@/components/patterns/StatNumber";
import { getFantasyPlayerDetail } from "@/db/fantasy-queries";
import { dailyMoves, fantasyEuros, formatCountdown, pointsPerMillion } from "@/lib/fantasy";
import { nowSeconds, today } from "@/lib/today";
import { cn } from "@/rr-design/components/cn";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const player = await getFantasyPlayerDetail(id);
  return {
    title: player ? `${player.nickname} · Fantasy` : "Jugador",
    description: player ? `Evolución de precio y cláusula de ${player.nickname}.` : undefined,
  };
}

export default async function FantasyPlayerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const p = await getFantasyPlayerDetail(id);
  if (!p) notFound();

  const now = nowSeconds();
  // Diez días es lo que cabe de un vistazo sin scroll y cubre dos ciclos de
  // mercado completos, que es el horizonte con el que se decide un fichaje.
  const moves = dailyMoves(p.series, 10);
  const locked = p.lockedUntil != null && p.lockedUntil > now;
  const totalPoints = p.weekPoints.reduce((s, w) => s + w.points, 0);
  const ppm = pointsPerMillion(totalPoints || (p.lastSeasonPoints ?? 0), p.marketValue);

  return (
    <div className="flex flex-col gap-10">
      <div>
        <Link
          href="/fantasy/jugadores"
          className="inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft className="size-3.5" />
          Jugadores
        </Link>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <PositionChip positionId={p.positionId} />
          <h1 className="font-display text-4xl leading-none sm:text-5xl">{p.nickname}</h1>
          {p.playerStatus && p.playerStatus !== "ok" ? (
            <span className="rounded-sm border border-warning/40 px-1.5 py-0.5 font-mono text-[0.5rem] uppercase tracking-[0.12em] text-warning">
              {p.playerStatus}
            </span>
          ) : null}
        </div>

        <p className="mt-2 font-mono text-[0.58rem] uppercase tracking-[0.22em] text-muted-foreground">
          {p.ownerName ? (
            <>
              En la plantilla de{" "}
              <span className={p.ownerIsMe ? "text-accent" : "text-foreground"}>
                {p.ownerName}
              </span>
            </>
          ) : (
            "Sin dueño en tu liga"
          )}
          {p.listing ? " · en venta hoy" : null}
        </p>
      </div>

      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
        <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
        <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
          <StatNumber
            value={fantasyEuros(p.marketValue)}
            label="Valor de mercado"
            sub={`Máximo ${fantasyEuros(p.peak)} · mínimo ${fantasyEuros(p.trough)}`}
            tone="accent"
            glow
          />
          <div className="flex flex-col gap-1">
            <span className="font-mono text-[0.6rem] uppercase tracking-[0.28em] text-muted-foreground">
              Hoy · 7 días
            </span>
            <span className="flex items-baseline gap-4">
              <Delta value={p.deltaDay} showZero className="text-base" />
              <Delta value={p.deltaWeek} showZero className="text-base" />
            </span>
          </div>
          <StatNumber
            value={p.buyoutClause ? fantasyEuros(p.buyoutClause) : "—"}
            label="Cláusula"
            sub={
              p.buyoutClause == null
                ? "No lo tiene nadie"
                : locked
                  ? `Blindada ${formatCountdown(p.lockedUntil! - now)}`
                  : "Se puede pagar ya"
            }
          />
          <StatNumber
            value={ppm > 0 ? ppm.toFixed(1) : "—"}
            label="Puntos por millón"
            sub={
              totalPoints > 0
                ? `${totalPoints} pts esta temporada`
                : p.lastSeasonPoints
                  ? `${p.lastSeasonPoints} pts la pasada`
                  : "Sin puntos registrados"
            }
          />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <Eyebrow>Evolución del precio</Eyebrow>
        <div className="rounded-lg border border-border bg-surface p-4 sm:p-6">
          <PriceChart series={p.series} />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Eyebrow>Día a día</Eyebrow>
          <p className="font-editorial text-xs text-muted-foreground">
            Variación y precio de cierre
          </p>
        </div>
        <PriceMoves moves={moves} today={today()} />
      </section>

      {p.listing ? (
        <section className="flex flex-col gap-4">
          <Eyebrow>En el mercado</Eyebrow>
          <div className="flex flex-wrap items-end gap-x-14 gap-y-6 rounded-lg border border-border bg-surface px-6 py-5">
            <StatNumber
              value={p.listing.salePrice ? fantasyEuros(p.listing.salePrice) : "—"}
              label="Piden"
              sub={
                p.listing.salePrice && p.marketValue
                  ? `${p.listing.salePrice < p.marketValue ? "por debajo" : "por encima"} de su valor`
                  : undefined
              }
            />
            <StatNumber
              value={p.listing.bids ?? 0}
              label="Pujas"
              sub={p.listing.bids ? "Hay competencia" : "Nadie ha pujado"}
            />
            <StatNumber
              value={p.listing.expiresAt ? formatCountdown(p.listing.expiresAt - now) : "—"}
              label="Cierra en"
            />
          </div>
        </section>
      ) : null}

      {p.weekPoints.length > 0 ? (
        <section className="flex flex-col gap-4">
          <Eyebrow>Puntos por jornada</Eyebrow>
          <div className="flex flex-wrap gap-1.5">
            {p.weekPoints.map((w) => (
              <span
                key={w.week}
                title={`Jornada ${w.week}`}
                className={cn(
                  "tabular grid h-12 w-11 place-items-center rounded border font-display text-base",
                  w.points >= 8 && "border-success/50 text-success",
                  w.points >= 4 && w.points < 8 && "border-border text-foreground",
                  w.points < 4 && "border-border/60 text-muted-foreground",
                )}
              >
                {w.points}
              </span>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
