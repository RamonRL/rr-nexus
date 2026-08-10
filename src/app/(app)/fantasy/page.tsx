import type { Metadata } from "next";
import { ActivityFeed } from "@/components/fantasy/ActivityFeed";
import { ChangesDigest } from "@/components/fantasy/ChangesDigest";
import { FantasyEmpty } from "@/components/fantasy/bits";
import { ManagerLedger } from "@/components/fantasy/ManagerLedger";
import { MyTeamBanner } from "@/components/fantasy/MyTeamBanner";
import { WatchLists, type WatchItem } from "@/components/fantasy/WatchLists";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import {
  getFantasyChanges,
  getFantasyClauses,
  getFantasyFeed,
  getFantasyLedger,
  getFantasyMarket,
  getFantasyRisk,
} from "@/db/fantasy-queries";
import { nowSeconds } from "@/lib/today";

export const metadata: Metadata = {
  title: "Fantasy · Liga",
  description: "La contabilidad de la liga y el registro de movimientos.",
};

export default async function FantasyLigaPage() {
  const now = nowSeconds();
  const [ledger, feed, changes, market, clauses, risk] = await Promise.all([
    getFantasyLedger(),
    getFantasyFeed(500),
    getFantasyChanges(),
    getFantasyMarket(),
    getFantasyClauses(),
    getFantasyRisk(),
  ]);

  const hasChanges =
    changes.risers.length + changes.fallers.length + changes.clauseRaises.length +
    changes.moves.length > 0;

  const me = ledger.myTeamId
    ? (ledger.managers.find((m) => m.teamId === ledger.myTeamId) ?? null)
    : null;

  /** Mis jugadores por orden de apertura de cláusula: a quién puedo perder antes. */
  const myClauses: WatchItem[] = [...risk.players]
    .sort((a, b) => (a.lockedUntil ?? 0) - (b.lockedUntil ?? 0))
    .slice(0, 5)
    .map((p) => ({
      playerId: p.playerId,
      nickname: p.nickname,
      positionId: p.positionId,
      marketValue: p.marketValue,
      price: p.buyoutClause,
      secondsToUnlock: Math.max(0, (p.lockedUntil ?? 0) - now),
    }));

  /**
   * Lo que más sube del escaparate del juego. Sin dueño = lo vende el juego.
   * El precio que se muestra es el valor de mercado, que es la puja mínima.
   */
  const marketRisers: WatchItem[] = market.rows
    .filter((r) => r.sellerName == null)
    .sort((a, b) => b.deltaDay - a.deltaDay)
    .slice(0, 5)
    .map((r) => ({
      playerId: r.playerId,
      nickname: r.nickname,
      positionId: r.positionId,
      marketValue: r.marketValue,
      price: r.marketValue,
      delta: r.deltaDay,
    }));

  /** Rivales por orden de apertura: a quién puedo llevarme y cuándo. */
  const rivalClauses: WatchItem[] = clauses.rows.slice(0, 5).map((r) => ({
    playerId: r.playerId,
    nickname: r.nickname,
    positionId: r.positionId,
    marketValue: r.marketValue,
    price: r.buyoutClause,
    secondsToUnlock: r.secondsToUnlock,
    owner: r.ownerName,
  }));

  if (ledger.managers.length === 0) {
    return (
      <FantasyEmpty title="Sin datos todavía">
        Aún no se ha capturado nada de la liga. En cuanto el puente entre con tus
        credenciales y corra la primera captura, aquí aparecerá la contabilidad de
        cada participante.
      </FantasyEmpty>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      {me ? (
        <MyTeamBanner me={me} total={ledger.managers.length} />
      ) : (
        <FantasyEmpty title="Sin identificar tu equipo">
          La captura todavía no ha resuelto cuál de los participantes eres. En
          cuanto lo haga, aquí estará tu patrimonio, tu caja y tu posición.
        </FantasyEmpty>
      )}

      <WatchLists mine={myClauses} market={marketRisers} rivals={rivalClauses} />

      {ledger.unknownTypes.length > 0 ? (
        <p className="rounded-lg border border-warning/40 bg-surface px-5 py-4 font-editorial text-sm text-muted-foreground">
          Han aparecido movimientos de un tipo que todavía no sé interpretar (
          <span className="tabular font-mono text-xs text-warning">
            {ledger.unknownTypes.join(", ")}
          </span>
          ). Ese dinero <strong className="text-foreground">no está contabilizado</strong> en
          las cifras de abajo. Los eventos están guardados en crudo, así que en cuanto
          se mapeen las cuentas se recalculan solas.
        </p>
      ) : null}

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Eyebrow>Contabilidad</Eyebrow>
          <p className="font-editorial text-xs text-muted-foreground">
            Ordena por cualquier columna
          </p>
        </div>
        <ManagerLedger managers={ledger.managers} myTeamId={ledger.myTeamId} />
        <p className="max-w-3xl font-editorial text-xs text-muted-foreground">
          La app oficial solo enseña tu propio saldo: el de los demás está
          reconstruido reproduciendo el registro de movimientos sobre el presupuesto
          de partida. Los movimientos son exactos; el saldo absoluto de los rivales
          depende de que su presupuesto inicial fuera el estándar de{" "}
          <span className="tabular">100 M</span>.
        </p>
      </section>

      {hasChanges ? (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Eyebrow>Qué cambió</Eyebrow>
            <p className="font-editorial text-xs text-muted-foreground">
              Frente a la captura anterior
            </p>
          </div>
          <ChangesDigest changes={changes} />
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Eyebrow>Movimientos · {feed.length}</Eyebrow>
          {feed.length > 25 ? (
            <p className="font-editorial text-xs text-muted-foreground">25 por página</p>
          ) : null}
        </div>
        {feed.length === 0 ? (
          <FantasyEmpty title="Liga en calma">
            Todavía no se ha movido nada. Cuando empiece el mercado, aquí quedará
            cada compra, cada venta y cada clausulazo con su precio y su hora.
          </FantasyEmpty>
        ) : (
          <ActivityFeed rows={feed} />
        )}
      </section>
    </div>
  );
}
