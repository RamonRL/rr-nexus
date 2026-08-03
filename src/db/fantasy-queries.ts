import "server-only";
import { desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  fantasyActivity,
  fantasyManagers,
  fantasyMarket,
  fantasyPlayers,
  fantasyPrices,
  fantasySquads,
  fantasyStandings,
  fantasySync,
} from "@/db/schema";
import {
  clauseTargets,
  type ClauseTarget,
  type LedgerEvent,
  type ManagerLedger,
  moneyMoved,
  pointsPerMillion,
  replayLedger,
} from "@/lib/fantasy";

/**
 * Lecturas del módulo Fantasy.
 *
 * Misma regla de la casa que `queries.ts`: **nada de aquí lanza**. Si la captura
 * todavía no ha corrido, o Turso no responde, se devuelve el estado vacío y la
 * pantalla lo dice. Una liga sin datos aún es un estado legítimo, no un fallo.
 */
async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.warn(`[fantasy] ${label} falló, se devuelve el estado vacío:`, err);
    return fallback;
  }
}

/** La fecha más reciente de una tabla con foto diaria. */
async function latestDate(table: typeof fantasySquads | typeof fantasyMarket | typeof fantasyPrices) {
  const rows = await db
    .select({ date: sql<string>`max(${table.date})` })
    .from(table);
  return rows[0]?.date ?? null;
}

/* ── Estado de la captura ────────────────────────────────────────────────── */

export type SyncRow = {
  kind: string;
  syncedAt: number;
  ok: boolean;
  rows: number;
  detail: string | null;
};

export async function getFantasySync(): Promise<SyncRow[]> {
  return safe("sync", async () => db.select().from(fantasySync), []);
}

/* ── La contabilidad ─────────────────────────────────────────────────────── */

export type LedgerView = {
  managers: ManagerLedger[];
  /** Tipos de actividad sin mapear. Si aparece alguno, hay dinero sin contar. */
  unknownTypes: number[];
  moneyMoved: number;
  totalOperations: number;
  /** Mi propio equipo, para poder destacarlo. */
  myTeamId: string | null;
};

const EMPTY_LEDGER: LedgerView = {
  managers: [],
  unknownTypes: [],
  moneyMoved: 0,
  totalOperations: 0,
  myTeamId: null,
};

/**
 * La caja de cada participante, reconstruida desde el libro mayor.
 *
 * No se pide a la API porque **no se puede**: el saldo de un equipo ajeno
 * responde 403. Se reproduce el registro de movimientos en orden cronológico
 * sobre el presupuesto de partida, que es la única forma de saber cuánto tiene
 * cada uno.
 */
export async function getFantasyLedger(): Promise<LedgerView> {
  return safe(
    "ledger",
    async () => {
      const managers = await db.select().from(fantasyManagers);
      if (managers.length === 0) return EMPTY_LEDGER;

      const events = await db
        .select({
          eventKey: fantasyActivity.eventKey,
          at: fantasyActivity.at,
          activityTypeId: fantasyActivity.activityTypeId,
          fromTeamId: fantasyActivity.fromTeamId,
          toTeamId: fantasyActivity.toTeamId,
          playerId: fantasyActivity.playerId,
          amount: fantasyActivity.amount,
        })
        .from(fantasyActivity);

      // El valor de plantilla sale de la clasificación más reciente que haya.
      const week = await db
        .select({ week: sql<number>`max(${fantasyStandings.week})` })
        .from(fantasyStandings);
      const latestWeek = week[0]?.week ?? null;

      const teamValues: Record<string, number> = {};
      if (latestWeek != null) {
        const standings = await db
          .select()
          .from(fantasyStandings)
          .where(eq(fantasyStandings.week, latestWeek));
        for (const s of standings) {
          if (s.teamValue != null) teamValues[s.teamId] = s.teamValue;
        }
      }

      const result = replayLedger(
        events as LedgerEvent[],
        managers.map((m) => ({
          teamId: m.teamId,
          managerName: m.managerName,
          initialBudget: m.initialBudget,
        })),
        teamValues,
      );

      return {
        managers: result.managers,
        unknownTypes: result.unknownTypes,
        moneyMoved: moneyMoved(result.managers),
        totalOperations: result.managers.reduce((s, m) => s + m.operations, 0),
        myTeamId: managers.find((m) => m.isMe)?.teamId ?? null,
      };
    },
    EMPTY_LEDGER,
  );
}

/* ── El libro mayor ──────────────────────────────────────────────────────── */

export type FeedRow = {
  eventKey: string;
  at: number;
  activityTypeId: number;
  amount: number | null;
  fromName: string | null;
  toName: string | null;
  playerName: string | null;
  playerImage: string | null;
};

/**
 * El registro de movimientos, del más reciente al más antiguo, ya resuelto con
 * los nombres de mánager y de jugador.
 */
export async function getFantasyFeed(limit = 80): Promise<FeedRow[]> {
  return safe(
    "feed",
    async () => {
      const rows = await db
        .select()
        .from(fantasyActivity)
        .orderBy(desc(fantasyActivity.at))
        .limit(limit);
      if (rows.length === 0) return [];

      const managers = await db.select().from(fantasyManagers);
      const nameOf = new Map(managers.map((m) => [m.teamId, m.managerName]));

      const playerIds = [...new Set(rows.map((r) => r.playerId).filter(Boolean))] as string[];
      const players = playerIds.length
        ? await db
            .select()
            .from(fantasyPlayers)
            .where(inArray(fantasyPlayers.playerId, playerIds))
        : [];
      const playerOf = new Map(players.map((p) => [p.playerId, p]));

      return rows.map((r) => {
        const p = r.playerId ? playerOf.get(r.playerId) : undefined;
        return {
          eventKey: r.eventKey,
          at: r.at,
          activityTypeId: r.activityTypeId,
          amount: r.amount,
          fromName: r.fromTeamId ? (nameOf.get(r.fromTeamId) ?? null) : null,
          toName: r.toTeamId ? (nameOf.get(r.toTeamId) ?? null) : null,
          playerName: p?.nickname ?? null,
          playerImage: p?.image ?? null,
        };
      });
    },
    [],
  );
}

/* ── Precios ─────────────────────────────────────────────────────────────── */

/** Precio de hoy y variación, por jugador. */
export type PriceInfo = {
  marketValue: number;
  deltaDay: number;
  deltaWeek: number;
};

/**
 * Precios actuales y sus variaciones, en una sola pasada.
 *
 * Se leen los últimos ocho días de golpe y se calcula en memoria: son unas
 * cinco mil filas y una consulta, frente a una consulta por jugador.
 */
async function priceIndex(): Promise<Map<string, PriceInfo>> {
  const last = await latestDate(fantasyPrices);
  if (!last) return new Map();

  const from = new Date(`${last}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - 8);
  const fromIso = from.toISOString().slice(0, 10);

  const rows = await db
    .select()
    .from(fantasyPrices)
    .where(gte(fantasyPrices.date, fromIso));

  const byPlayer = new Map<string, { date: string; value: number }[]>();
  for (const r of rows) {
    const list = byPlayer.get(r.playerId) ?? [];
    list.push({ date: r.date, value: r.marketValue });
    byPlayer.set(r.playerId, list);
  }

  const out = new Map<string, PriceInfo>();
  for (const [playerId, list] of byPlayer) {
    list.sort((a, b) => a.date.localeCompare(b.date));
    const current = list[list.length - 1];
    const yesterday = list[list.length - 2] ?? current;
    const weekAgo = list[0] ?? current;
    out.set(playerId, {
      marketValue: current.value,
      deltaDay: current.value - yesterday.value,
      deltaWeek: current.value - weekAgo.value,
    });
  }
  return out;
}

/* ── El mercado ──────────────────────────────────────────────────────────── */

export type MarketRow = {
  playerId: string;
  nickname: string;
  image: string | null;
  positionId: number;
  playerStatus: string | null;
  salePrice: number;
  marketValue: number;
  /** Diferencia entre lo que piden y lo que vale. Negativo es chollo. */
  discount: number;
  deltaDay: number;
  deltaWeek: number;
  lastSeasonPoints: number | null;
  ppm: number;
  expiresAt: number | null;
  sellerName: string | null;
};

export type MarketView = { date: string | null; rows: MarketRow[] };

/**
 * El mercado del día, cruzado con el precio real de cada jugador.
 *
 * El listado del API no dice quién vende: se resuelve contra la foto de
 * plantillas del mismo día, que sí sabe de quién es cada jugador.
 */
export async function getFantasyMarket(): Promise<MarketView> {
  return safe(
    "market",
    async () => {
      const date = await latestDate(fantasyMarket);
      if (!date) return { date: null, rows: [] };

      const entries = await db
        .select()
        .from(fantasyMarket)
        .where(eq(fantasyMarket.date, date));
      if (entries.length === 0) return { date, rows: [] };

      const ids = entries.map((e) => e.playerId);
      const [players, prices, owners, managers] = await Promise.all([
        db.select().from(fantasyPlayers).where(inArray(fantasyPlayers.playerId, ids)),
        priceIndex(),
        db.select().from(fantasySquads).where(eq(fantasySquads.date, date)),
        db.select().from(fantasyManagers),
      ]);

      const playerOf = new Map(players.map((p) => [p.playerId, p]));
      const ownerOf = new Map(owners.map((s) => [s.playerId, s.teamId]));
      const nameOf = new Map(managers.map((m) => [m.teamId, m.managerName]));

      const rows: MarketRow[] = entries.flatMap((e) => {
        const p = playerOf.get(e.playerId);
        if (!p) return [];
        const price = prices.get(e.playerId);
        const marketValue = price?.marketValue ?? 0;
        const salePrice = e.salePrice ?? marketValue;
        const ownerTeam = ownerOf.get(e.playerId);
        return [
          {
            playerId: e.playerId,
            nickname: p.nickname,
            image: p.image,
            positionId: p.positionId,
            playerStatus: p.playerStatus,
            salePrice,
            marketValue,
            discount: marketValue ? salePrice - marketValue : 0,
            deltaDay: price?.deltaDay ?? 0,
            deltaWeek: price?.deltaWeek ?? 0,
            lastSeasonPoints: p.lastSeasonPoints,
            ppm: pointsPerMillion(p.lastSeasonPoints ?? 0, marketValue),
            expiresAt: e.expiresAt,
            sellerName: ownerTeam ? (nameOf.get(ownerTeam) ?? null) : null,
          },
        ];
      });

      rows.sort((a, b) => b.salePrice - a.salePrice);
      return { date, rows };
    },
    { date: null, rows: [] },
  );
}

/* ── Cláusulas ───────────────────────────────────────────────────────────── */

export type ClauseRow = ClauseTarget & {
  nickname: string;
  image: string | null;
  positionId: number;
  ownerName: string;
  marketValue: number;
  /** Cuánto se paga de más sobre lo que vale. */
  premium: number;
};

export type ClauseView = {
  date: string | null;
  rows: ClauseRow[];
  /** Mi caja, para saber a quién puedo permitirme. */
  budget: number | null;
  myTeamId: string | null;
};

/**
 * A quién se puede clausular, cuánto cuesta y cuándo se abre la ventana.
 *
 * Es la pantalla que biwenger-tracker nunca tuvo. Los datos salen de recorrer
 * las plantillas rivales: el API no expone las cláusulas como recurso propio.
 */
export async function getFantasyClauses(): Promise<ClauseView> {
  return safe(
    "clauses",
    async () => {
      const date = await latestDate(fantasySquads);
      if (!date) return { date: null, rows: [], budget: null, myTeamId: null };

      const [squad, managers, ledger, prices] = await Promise.all([
        db.select().from(fantasySquads).where(eq(fantasySquads.date, date)),
        db.select().from(fantasyManagers),
        getFantasyLedger(),
        priceIndex(),
      ]);

      const myTeamId = managers.find((m) => m.isMe)?.teamId ?? null;
      const budget = myTeamId
        ? (ledger.managers.find((m) => m.teamId === myTeamId)?.cash ?? null)
        : null;

      const targets = clauseTargets(
        squad.map((s) => ({
          playerId: s.playerId,
          teamId: s.teamId,
          buyoutClause: s.buyoutClause,
          buyoutClauseLockedUntil: s.buyoutClauseLockedUntil,
        })),
        {
          nowSec: Math.floor(Date.now() / 1000),
          budget: budget ?? undefined,
          excludeTeamId: myTeamId ?? undefined,
        },
      );

      const ids = targets.map((t) => t.playerId);
      const players = ids.length
        ? await db.select().from(fantasyPlayers).where(inArray(fantasyPlayers.playerId, ids))
        : [];
      const playerOf = new Map(players.map((p) => [p.playerId, p]));
      const nameOf = new Map(managers.map((m) => [m.teamId, m.managerName]));

      const rows: ClauseRow[] = targets.flatMap((t) => {
        const p = playerOf.get(t.playerId);
        if (!p) return [];
        const marketValue = prices.get(t.playerId)?.marketValue ?? 0;
        return [
          {
            ...t,
            nickname: p.nickname,
            image: p.image,
            positionId: p.positionId,
            ownerName: nameOf.get(t.teamId) ?? "—",
            marketValue,
            premium: marketValue ? t.buyoutClause - marketValue : 0,
          },
        ];
      });

      return { date, rows, budget, myTeamId };
    },
    { date: null, rows: [], budget: null, myTeamId: null },
  );
}

/* ── Plantillas ──────────────────────────────────────────────────────────── */

export type SquadPlayerRow = {
  playerId: string;
  nickname: string;
  image: string | null;
  positionId: number;
  playerStatus: string | null;
  marketValue: number;
  deltaDay: number;
  deltaWeek: number;
  buyoutClause: number | null;
  lockedUntil: number | null;
  lastSeasonPoints: number | null;
};

export type SquadView = {
  teamId: string;
  managerName: string;
  isMe: boolean;
  teamValue: number;
  players: SquadPlayerRow[];
};

/** Todas las plantillas de la liga, la propia primero. */
export async function getFantasySquads(): Promise<{ date: string | null; squads: SquadView[] }> {
  return safe(
    "squads",
    async () => {
      const date = await latestDate(fantasySquads);
      if (!date) return { date: null, squads: [] };

      const [rows, managers, players, prices] = await Promise.all([
        db.select().from(fantasySquads).where(eq(fantasySquads.date, date)),
        db.select().from(fantasyManagers),
        db.select().from(fantasyPlayers),
        priceIndex(),
      ]);

      const playerOf = new Map(players.map((p) => [p.playerId, p]));
      const byTeam = new Map<string, SquadPlayerRow[]>();

      for (const r of rows) {
        const p = playerOf.get(r.playerId);
        if (!p) continue;
        const price = prices.get(r.playerId);
        const list = byTeam.get(r.teamId) ?? [];
        list.push({
          playerId: r.playerId,
          nickname: p.nickname,
          image: p.image,
          positionId: p.positionId,
          playerStatus: p.playerStatus,
          marketValue: price?.marketValue ?? 0,
          deltaDay: price?.deltaDay ?? 0,
          deltaWeek: price?.deltaWeek ?? 0,
          buyoutClause: r.buyoutClause,
          lockedUntil: r.buyoutClauseLockedUntil,
          lastSeasonPoints: p.lastSeasonPoints,
        });
        byTeam.set(r.teamId, list);
      }

      const squads: SquadView[] = managers.map((m) => {
        const list = (byTeam.get(m.teamId) ?? []).sort(
          (a, b) => a.positionId - b.positionId || b.marketValue - a.marketValue,
        );
        return {
          teamId: m.teamId,
          managerName: m.managerName,
          isMe: m.isMe,
          teamValue: list.reduce((s, p) => s + p.marketValue, 0),
          players: list,
        };
      });

      squads.sort((a, b) => Number(b.isMe) - Number(a.isMe) || b.teamValue - a.teamValue);
      return { date, squads };
    },
    { date: null, squads: [] },
  );
}

/* ── Catálogo ────────────────────────────────────────────────────────────── */

export type CatalogRow = SquadPlayerRow & {
  ownerName: string | null;
  ppm: number;
  onSale: boolean;
};

/** Los 688 jugadores con su precio, su dueño y su variación. */
export async function getFantasyCatalog(): Promise<CatalogRow[]> {
  return safe(
    "catalog",
    async () => {
      const [players, prices, managers] = await Promise.all([
        db.select().from(fantasyPlayers),
        priceIndex(),
        db.select().from(fantasyManagers),
      ]);
      if (players.length === 0) return [];

      const squadDate = await latestDate(fantasySquads);
      const marketDate = await latestDate(fantasyMarket);

      const owners = squadDate
        ? await db.select().from(fantasySquads).where(eq(fantasySquads.date, squadDate))
        : [];
      const onMarket = marketDate
        ? await db.select().from(fantasyMarket).where(eq(fantasyMarket.date, marketDate))
        : [];

      const ownerOf = new Map(owners.map((s) => [s.playerId, s]));
      const nameOf = new Map(managers.map((m) => [m.teamId, m.managerName]));
      const forSale = new Set(onMarket.map((m) => m.playerId));

      return players
        .map((p) => {
          const price = prices.get(p.playerId);
          const owned = ownerOf.get(p.playerId);
          const marketValue = price?.marketValue ?? 0;
          return {
            playerId: p.playerId,
            nickname: p.nickname,
            image: p.image,
            positionId: p.positionId,
            playerStatus: p.playerStatus,
            marketValue,
            deltaDay: price?.deltaDay ?? 0,
            deltaWeek: price?.deltaWeek ?? 0,
            buyoutClause: owned?.buyoutClause ?? null,
            lockedUntil: owned?.buyoutClauseLockedUntil ?? null,
            lastSeasonPoints: p.lastSeasonPoints,
            ownerName: owned ? (nameOf.get(owned.teamId) ?? null) : null,
            ppm: pointsPerMillion(p.lastSeasonPoints ?? 0, marketValue),
            onSale: forSale.has(p.playerId),
          };
        })
        .sort((a, b) => b.marketValue - a.marketValue);
    },
    [],
  );
}

/** Serie de precios de un jugador, para su ficha. */
export async function getFantasyPriceSeries(playerId: string) {
  return safe(
    "priceSeries",
    async () =>
      db
        .select({ date: fantasyPrices.date, marketValue: fantasyPrices.marketValue })
        .from(fantasyPrices)
        .where(eq(fantasyPrices.playerId, playerId))
        .orderBy(fantasyPrices.date),
    [],
  );
}
