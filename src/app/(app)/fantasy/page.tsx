import type { Metadata } from "next";
import { moduleByHref } from "@/components/nav-config";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { RoadmapEmptyState } from "@/components/patterns/RoadmapEmptyState";
import { StatNumber } from "@/components/patterns/StatNumber";
import {
  fetchCurrentWeek,
  fetchPlayers,
  isFantasyConfigured,
  type FantasyPlayer,
} from "@/lib/bridges/fantasy";
import { fantasyEuros, pointsPerMillion } from "@/lib/fantasy";
import { daysUntil } from "@/lib/today";

const MODULE = moduleByHref("/fantasy");

export const metadata: Metadata = {
  title: "Fantasy",
  description: MODULE.blurb,
};

/** Etiqueta de posición. El API las numera; los números no se enseñan. */
const POSITIONS: Record<number, string> = {
  1: "POR",
  2: "DEF",
  3: "MED",
  4: "DEL",
  5: "ENT",
};

export default async function FantasyPage() {
  // Los datos públicos no necesitan credenciales: el catálogo y el calendario
  // se pueden pintar aunque el puente de la liga privada esté sin configurar.
  const [weekResult, playersResult] = await Promise.all([
    fetchCurrentWeek(),
    fetchPlayers(),
  ]);

  const configured = isFantasyConfigured();
  const players = playersResult.ok ? playersResult.players : [];
  const daysToKickoff = weekResult.ok
    ? daysUntil(weekResult.week.openingWeekDate)
    : null;

  const priciest = [...players]
    .sort((a, b) => b.marketValue - a.marketValue)
    .slice(0, 10);

  return (
    <div className="flex flex-col gap-12">
      <ModuleHeader item={MODULE} />

      {!configured ? (
        <section className="rounded-lg border border-border bg-surface px-5 py-4">
          <Eyebrow>Puente sin configurar</Eyebrow>
          <p className="mt-3 max-w-2xl font-editorial text-sm text-muted-foreground">
            La contabilidad de la liga necesita entrar con tu cuenta de LaLiga
            Fantasy. Falta poner <span className="font-mono text-xs">FANTASY_EMAIL</span>{" "}
            y <span className="font-mono text-xs">FANTASY_PASSWORD</span> en el
            entorno. Mientras tanto, lo que se ve aquí abajo son los datos
            públicos del juego, que no piden identificarse.
          </p>
        </section>
      ) : null}

      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
        <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
        <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
          <StatNumber
            value={
              daysToKickoff == null ? "—" : daysToKickoff > 0 ? daysToKickoff : 0
            }
            label={daysToKickoff != null && daysToKickoff <= 0 ? "En juego" : "Días para el estreno"}
            sub={
              weekResult.ok
                ? `Jornada ${weekResult.week.weekNumber} · ${formatDate(weekResult.week.openingWeekDate)}`
                : "Calendario no disponible"
            }
            tone="accent"
            glow
          />
          <StatNumber
            value={players.length || "—"}
            label="Jugadores en el catálogo"
            sub={players.length ? "Precios actualizados a diario" : undefined}
          />
          <StatNumber
            value={players.length ? fantasyEuros(marketCap(players)) : "—"}
            label="Valor de LaLiga"
            sub={players.length ? "Suma de todos los precios" : undefined}
          />
        </div>
      </section>

      {players.length > 0 ? (
        <section className="flex flex-col gap-4">
          <Eyebrow>Los más caros</Eyebrow>
          <p className="max-w-2xl font-editorial text-sm text-muted-foreground">
            Del catálogo público, sin liga de por medio. Cuando el puente esté en
            marcha, esta tabla dará paso a la contabilidad de los participantes.
          </p>
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="grid grid-cols-[2rem_1fr_auto_auto] gap-3 border-b border-border bg-surface-2 px-4 py-2 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
              <span>Pos</span>
              <span>Jugador</span>
              <span className="w-20 text-right">Precio</span>
              <span className="w-16 text-right">Pts/M</span>
            </div>
            <div className="divide-y divide-border/60">
              {priciest.map((p) => (
                <div
                  key={p.playerId}
                  className="grid grid-cols-[2rem_1fr_auto_auto] items-center gap-3 px-4 py-2.5"
                >
                  <span className="font-mono text-[0.55rem] uppercase tracking-[0.15em] text-muted-foreground">
                    {POSITIONS[p.positionId] ?? "—"}
                  </span>
                  <span className="truncate font-editorial text-sm">{p.nickname}</span>
                  <span className="tabular w-20 text-right font-display text-base leading-none">
                    {fantasyEuros(p.marketValue)}
                  </span>
                  <span className="tabular w-16 text-right font-mono text-xs text-muted-foreground">
                    {p.lastSeasonPoints
                      ? pointsPerMillion(p.lastSeasonPoints, p.marketValue).toFixed(1)
                      : "—"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <section className="flex flex-col gap-4">
          <Eyebrow>Catálogo no disponible</Eyebrow>
          <p className="max-w-2xl font-editorial text-sm text-muted-foreground">
            {playersResult.ok
              ? "El catálogo ha llegado vacío."
              : `No se ha podido leer el catálogo público de LaLiga Fantasy${
                  playersResult.detail ? ` · ${playersResult.detail}` : ""
                }.`}
          </p>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <Eyebrow>Lo que viene</Eyebrow>
        <RoadmapEmptyState item={MODULE} planned={PLANNED} />
      </section>
    </div>
  );
}

function marketCap(players: FantasyPlayer[]): number {
  return players.reduce((sum, p) => sum + p.marketValue, 0);
}

/** Fecha corta en español. El API manda ISO con zona de Madrid. */
function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Madrid",
  }).format(new Date(iso));
}

const PLANNED = [
  "Contabilidad por mánager: caja, plantilla y patrimonio de cada participante",
  "El libro mayor de la liga, con cada compra, venta y clausulazo",
  "Cláusulas rivales con su cuenta atrás para quedar clausulables",
  "El mercado diario con señales de infravalorado y tendencia",
  "Histórico de precios por jugador, con las pujas como medida de interés",
  "Mi plantilla, con subidas y bajadas desde que fiché a cada uno",
];
