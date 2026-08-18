import "server-only";
import { cache } from "react";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  fantasyActivity,
  fantasyBalances,
  fantasyClauseRaises,
  fantasyFavorites,
  fantasyManagers,
  fantasyMarket,
  fantasyPlayers,
  fantasyPoints,
  fantasyPrices,
  fantasySquads,
  fantasyStandings,
  fantasySync,
} from "@/db/schema";
import {
  ACTIVITY,
  clauseTargets,
  type ClauseTarget,
  type LedgerEvent,
  type ManagerLedger,
  maxBid,
  moneyMoved,
  pointsPerMillion,
  replayLedger,
  sellToBid,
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

/** `YYYY-MM-DD` de `days` días antes. Mediodía UTC: no lo cruza el cambio de hora. */
function backDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/** Jornadas que cuentan como "forma reciente". */
const FORM_WEEKS = 3;

/**
 * Puntos de esta temporada y forma reciente, por jugador.
 *
 * Hasta ahora la rentabilidad de las listas se calculaba con los puntos de la
 * **temporada pasada**, que es el único total que trae el catálogo — y que falta
 * para casi doscientos jugadores, entre ellos los más caros. Los de esta
 * temporada sí están archivados por jornada desde el primer día; usarlos es la
 * diferencia entre "cuánto valió el año pasado" y "cuánto está rindiendo ahora".
 */
async function seasonScoring(
  playerIds: string[],
): Promise<Map<string, { points: number; form: number }>> {
  const out = new Map<string, { points: number; form: number }>();
  if (playerIds.length === 0) return out;

  const rows = await db
    .select({
      playerId: fantasyPoints.playerId,
      week: fantasyPoints.week,
      points: fantasyPoints.points,
    })
    .from(fantasyPoints)
    .where(inArray(fantasyPoints.playerId, playerIds));
  if (rows.length === 0) return out;

  // La ventana de forma se mide contra la última jornada **de la liga**, no la
  // de cada jugador: si uno se ha perdido las tres últimas, su forma es cero, y
  // eso es información, no un hueco.
  const latestWeek = rows.reduce((max, r) => Math.max(max, r.week), 0);
  const from = latestWeek - FORM_WEEKS + 1;

  for (const r of rows) {
    const acc = out.get(r.playerId) ?? { points: 0, form: 0 };
    acc.points += r.points;
    if (r.week >= from) acc.form += r.points;
    out.set(r.playerId, acc);
  }
  return out;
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

/**
 * Una fila de la tabla de contabilidad.
 *
 * `dailyRise` no sale del libro mayor —no es dinero movido, es revalorización—
 * así que se añade aquí y no en la lógica pura del replay: se calcula sumando
 * la variación de hoy de cada jugador de su plantilla.
 */
export type LedgerRow = ManagerLedger & {
  dailyRise: number;
  /** De la clasificación, no del libro mayor. */
  position: number | null;
  points: number | null;
  squadSize: number;
};

export type LedgerView = {
  managers: LedgerRow[];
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
export const getFantasyLedger = cache(async function getFantasyLedger(): Promise<LedgerView> {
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

      const week = await db
        .select({ week: sql<number>`max(${fantasyStandings.week})` })
        .from(fantasyStandings);
      const latestWeek = week[0]?.week ?? null;

      /**
       * El valor de plantilla se calcula sumando la foto más reciente a precio
       * de hoy, no se copia de la clasificación.
       *
       * Las dos cifras son la misma —comprobado al euro en los ocho equipos—,
       * pero la de la clasificación va por jornada y se sobrescribe, así que no
       * sirve para reconstruir un día pasado ni para cuadrar con la subida
       * diaria, que ya se calcula de esta misma foto. Que patrimonio y subida
       * salgan de la misma fuente es lo que evita que se contradigan.
       *
       * La clasificación queda de red: si a un equipo le falta la foto, mejor
       * el número del juego que un cero.
       */
      const squadDate = await latestDate(fantasySquads);
      const teamValues: Record<string, number> = {};
      const rises: Record<string, number> = {};
      const squadSizes: Record<string, number> = {};
      if (squadDate) {
        const [squad, prices] = await Promise.all([
          db.select().from(fantasySquads).where(eq(fantasySquads.date, squadDate)),
          priceIndex(),
        ]);
        for (const s of squad) {
          const price = prices.get(s.playerId);
          teamValues[s.teamId] = (teamValues[s.teamId] ?? 0) + (price?.marketValue ?? 0);
          rises[s.teamId] = (rises[s.teamId] ?? 0) + (price?.deltaDay ?? 0);
          squadSizes[s.teamId] = (squadSizes[s.teamId] ?? 0) + 1;
        }
      }

      if (latestWeek != null) {
        const standings = await db
          .select()
          .from(fantasyStandings)
          .where(eq(fantasyStandings.week, latestWeek));
        for (const s of standings) {
          if (s.teamValue != null && teamValues[s.teamId] == null) {
            teamValues[s.teamId] = s.teamValue;
          }
        }
      }

      // Los refuerzos de cláusula no vienen del feed: el juego no los publica.
      // Se deducen de las fotos diarias y se cobran aquí, a mitad de lo que
      // subió la cláusula, porque suben en relación uno a dos.
      const raises = await db.select().from(fantasyClauseRaises);
      const clauseCosts = raises.map((r) => ({
        teamId: r.teamId,
        // Mediodía del día detectado: no se sabe la hora exacta del pago, y
        // colocarlo a mediodía lo deja dentro de su día en la gráfica.
        at: Math.floor(new Date(`${r.date}T12:00:00Z`).getTime() / 1000),
        cost: r.cost,
      }));

      const result = replayLedger(
        events as LedgerEvent[],
        managers.map((m) => ({
          teamId: m.teamId,
          managerName: m.managerName,
          initialBudget: m.initialBudget,
        })),
        teamValues,
        clauseCosts,
      );

      // Posición y puntos son de la clasificación del juego, no del libro
      // mayor: son lo único de la portada que no se reconstruye.
      const standingOf = new Map<string, { position: number | null; points: number | null }>();
      if (latestWeek != null) {
        const rows_ = await db
          .select()
          .from(fantasyStandings)
          .where(eq(fantasyStandings.week, latestWeek));
        for (const r of rows_) standingOf.set(r.teamId, { position: r.position, points: r.points });
      }

      const rows: LedgerRow[] = result.managers.map((m) => ({
        ...m,
        dailyRise: rises[m.teamId] ?? 0,
        position: standingOf.get(m.teamId)?.position ?? null,
        points: standingOf.get(m.teamId)?.points ?? null,
        squadSize: squadSizes[m.teamId] ?? 0,
      }));

      return {
        managers: rows,
        unknownTypes: result.unknownTypes,
        moneyMoved: moneyMoved(result.managers),
        totalOperations: result.managers.reduce((s, m) => s + m.operations, 0),
        myTeamId: managers.find((m) => m.isMe)?.teamId ?? null,
      };
    },
    EMPTY_LEDGER,
  );
});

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
 *
 * **Un clausulazo se devuelve como una sola fila.** El juego puede emitirlo
 * como dos eventos —uno por cada parte— y el dinero se contabiliza a partir de
 * los dos, pero en el registro es *un* movimiento: alguien pagó la cláusula de
 * un jugador de otro. Verlo dos veces daría a entender que pasó dos veces.
 */
export async function getFantasyFeed(limit = 500): Promise<FeedRow[]> {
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

      // Fusión de los clausulazos partidos en dos eventos. La clave es el
      // jugador, el importe y el momento: dos apuntes que coinciden en las tres
      // cosas son las dos caras de la misma operación, y entre los dos aportan
      // el comprador y el vendedor.
      const merged = new Map<string, (typeof rows)[number] & { pairedFrom?: string | null; pairedTo?: string | null }>();
      const out: FeedRow[] = [];

      for (const r of rows) {
        if (r.activityTypeId !== ACTIVITY.CLAUSULA) {
          out.push(toFeedRow(r, r.fromTeamId, r.toTeamId));
          continue;
        }

        const key = `${r.playerId}:${r.amount}:${r.at}`;
        const twin = merged.get(key);
        if (!twin) {
          merged.set(key, r);
          continue;
        }
        // Cada evento sabe solo su lado; juntos completan la operación.
        out.push(
          toFeedRow(
            twin,
            twin.fromTeamId ?? r.fromTeamId,
            twin.toTeamId ?? r.toTeamId,
          ),
        );
        merged.delete(key);
      }

      // Los clausulazos que llegaron como un único evento (o cuyo gemelo cae
      // fuera de la ventana consultada) se pintan igual, con lo que tengan.
      for (const r of merged.values()) out.push(toFeedRow(r, r.fromTeamId, r.toTeamId));

      out.sort((a, b) => b.at - a.at || a.eventKey.localeCompare(b.eventKey));
      return out;

      function toFeedRow(
        r: (typeof rows)[number],
        fromTeamId: string | null,
        toTeamId: string | null,
      ): FeedRow {
        const p = r.playerId ? playerOf.get(r.playerId) : undefined;
        return {
          eventKey: r.eventKey,
          at: r.at,
          activityTypeId: r.activityTypeId,
          amount: r.amount,
          fromName: fromTeamId ? (nameOf.get(fromTeamId) ?? null) : null,
          toName: toTeamId ? (nameOf.get(toTeamId) ?? null) : null,
          playerName: p?.nickname ?? null,
          playerImage: p?.image ?? null,
        };
      }
    },
    [],
  );
}

/* ── Precios ─────────────────────────────────────────────────────────────── */

/** Precio de hoy y variación, por jugador. */
export type PriceInfo = {
  marketValue: number;
  deltaDay: number;
  /** La variación del día anterior. Comparada con la de hoy da la tendencia. */
  deltaPrevDay: number;
  deltaWeek: number;
};

/**
 * Precios actuales y sus variaciones, en una sola pasada.
 *
 * Se leen los últimos ocho días de golpe y se calcula en memoria: son unas
 * cinco mil filas y una consulta, frente a una consulta por jugador.
 */
const priceIndex = cache(async function priceIndex(): Promise<Map<string, PriceInfo>> {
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
    const twoDaysAgo = list[list.length - 3] ?? yesterday;
    const weekAgo = list[0] ?? current;
    out.set(playerId, {
      marketValue: current.value,
      deltaDay: current.value - yesterday.value,
      deltaPrevDay: yesterday.value - twoDaysAgo.value,
      deltaWeek: current.value - weekAgo.value,
    });
  }
  return out;
});

/* ── El mercado ──────────────────────────────────────────────────────────── */

export type MarketRow = {
  playerId: string;
  nickname: string;
  image: string | null;
  positionId: number;
  playerStatus: string | null;
  /** Lo que se pidio al publicarlo. Ya no se pinta: la puja no lo respeta. */
  salePrice: number;
  /**
   * Valor de mercado de hoy, que es **la puja minima**: el juego no acepta
   * ofertas por debajo, asi que es la unica cifra que importa para decidir.
   */
  marketValue: number;
  deltaDay: number;
  deltaPrevDay: number;
  deltaWeek: number;
  lastSeasonPoints: number | null;
  ppm: number;
  /** Puntos de esta temporada y forma de las últimas tres jornadas. */
  points: number;
  form: number;
  /**
   * Pujas recibidas hoy: el único indicador de demanda que da el juego, y se
   * borra al cerrar el mercado. Con `daysListed` dice si lleva días acumulando
   * pretendientes, que es lo que anticipa un salto de precio.
   */
  bids: number | null;
  bidsBefore: number | null;
  daysListed: number;
  expiresAt: number | null;
  sellerName: string | null;
  /** 0 si ya alcanza; si no, lo que hay que vender para poder pujar. */
  mustSell: number;
};

export type MarketView = {
  date: string | null;
  rows: MarketRow[];
  /** Mi puja máxima de hoy. Null si aún no se conoce mi equipo. */
  myMaxBid: number | null;
};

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
      if (!date) return { date: null, rows: [], myMaxBid: null };

      const all = await db
        .select()
        .from(fantasyMarket)
        .where(eq(fantasyMarket.date, date));

      /**
       * Solo las subastas vivas.
       *
       * La captura ya retira lo que cierra, pero entre el cierre y la siguiente
       * pasada hay un hueco, y un mercado que enseña una puja que ya no se puede
       * hacer es peor que un mercado vacío.
       */
      const nowSec = Math.floor(Date.now() / 1000);
      const entries = all.filter((e) => e.expiresAt == null || e.expiresAt > nowSec);
      if (entries.length === 0) return { date, rows: [], myMaxBid: null };

      const ids = entries.map((e) => e.playerId);
      const [players, prices, owners, managers, ledger, demand, scoring] = await Promise.all([
        db.select().from(fantasyPlayers).where(inArray(fantasyPlayers.playerId, ids)),
        priceIndex(),
        db.select().from(fantasySquads).where(eq(fantasySquads.date, date)),
        db.select().from(fantasyManagers),
        getFantasyLedger(),
        // Los días que lleva en el mercado y las pujas de la víspera.
        db
          .select({
            playerId: fantasyMarket.playerId,
            date: fantasyMarket.date,
            bids: fantasyMarket.bids,
          })
          .from(fantasyMarket)
          .where(and(gte(fantasyMarket.date, backDays(date, 7)), inArray(fantasyMarket.playerId, ids))),
        seasonScoring(ids),
      ]);

      const listedDays = new Map<string, string[]>();
      const bidsByKey = new Map<string, number | null>();
      for (const d of demand) {
        const list = listedDays.get(d.playerId) ?? [];
        list.push(d.date);
        listedDays.set(d.playerId, list);
        bidsByKey.set(`${d.date}:${d.playerId}`, d.bids);
      }
      const yesterday = backDays(date, 1);

      // Mi puja máxima decide la columna 'Pujable'. Sale del libro mayor, no de
      // la API: el saldo se reconstruye y la plantilla viene de la clasificación.
      const me = ledger.myTeamId
        ? ledger.managers.find((m) => m.teamId === ledger.myTeamId)
        : undefined;
      const myMaxBid = me ? maxBid(me) : null;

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
            deltaDay: price?.deltaDay ?? 0,
            deltaPrevDay: price?.deltaPrevDay ?? 0,
            deltaWeek: price?.deltaWeek ?? 0,
            lastSeasonPoints: p.lastSeasonPoints,
            // La rentabilidad se mide con los puntos de **esta** temporada; los
            // de la pasada solo entran mientras no haya jugado ninguna jornada,
            // y para casi doscientos jugadores no existen.
            ppm: pointsPerMillion(
              scoring.get(e.playerId)?.points || (p.lastSeasonPoints ?? 0),
              marketValue,
            ),
            points: scoring.get(e.playerId)?.points ?? 0,
            form: scoring.get(e.playerId)?.form ?? 0,
            bids: e.bids,
            bidsBefore: bidsByKey.get(`${yesterday}:${e.playerId}`) ?? null,
            daysListed: new Set(listedDays.get(e.playerId) ?? []).size,
            expiresAt: e.expiresAt,
            sellerName: ownerTeam ? (nameOf.get(ownerTeam) ?? null) : null,
            // Se mide contra el valor de mercado y no contra lo que pidieron al
            // publicarlo: la puja minima es el valor de hoy, y con un jugador
            // que ha subido desde que salio, lo segundo se quedaria corto.
            mustSell:
              myMaxBid == null ? 0 : sellToBid(marketValue || salePrice, myMaxBid),
          },
        ];
      });

      rows.sort((a, b) => b.marketValue - a.marketValue);
      return { date, rows, myMaxBid };
    },
    { date: null, rows: [], myMaxBid: null },
  );
}

/* ── Cláusulas ───────────────────────────────────────────────────────────── */

export type ClauseRow = ClauseTarget & {
  nickname: string;
  image: string | null;
  positionId: number;
  ownerName: string;
  marketValue: number;
  /** Lo que la cláusula pide de más sobre lo que vale el jugador. */
  gap: number;
  /** Lo que ha subido hoy y en la última semana: dice si el gap se va a cerrar solo. */
  deltaDay: number;
  deltaWeek: number;
  /** Marcado a mano para tenerlo vigilado. */
  favorite: boolean;
};

export type ClauseView = {
  date: string | null;
  rows: ClauseRow[];
  /** Mi caja, para saber a quién puedo permitirme. */
  budget: number | null;
  /** Y el valor de mi plantilla, que es lo que presta capacidad de puja. */
  squadValue: number | null;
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
      if (!date) {
        return { date: null, rows: [], budget: null, squadValue: null, myTeamId: null };
      }

      const [squad, managers, ledger, prices, favorites] = await Promise.all([
        db.select().from(fantasySquads).where(eq(fantasySquads.date, date)),
        db.select().from(fantasyManagers),
        getFantasyLedger(),
        priceIndex(),
        db.select({ playerId: fantasyFavorites.playerId }).from(fantasyFavorites),
      ]);
      const starred = new Set(favorites.map((f) => f.playerId));

      const myTeamId = managers.find((m) => m.isMe)?.teamId ?? null;
      const mine = myTeamId
        ? ledger.managers.find((m) => m.teamId === myTeamId)
        : undefined;
      const budget = mine?.cash ?? null;
      const squadValue = mine?.teamValue ?? null;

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
        const price = prices.get(t.playerId);
        const marketValue = price?.marketValue ?? 0;
        return [
          {
            ...t,
            nickname: p.nickname,
            image: p.image,
            positionId: p.positionId,
            ownerName: nameOf.get(t.teamId) ?? "—",
            marketValue,
            gap: marketValue ? t.buyoutClause - marketValue : 0,
            deltaDay: price?.deltaDay ?? 0,
            deltaWeek: price?.deltaWeek ?? 0,
            favorite: starred.has(t.playerId),
          },
        ];
      });

      return { date, rows, budget, squadValue, myTeamId };
    },
    { date: null, rows: [], budget: null, squadValue: null, myTeamId: null },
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
  /** La de ayer. Comparada con la de hoy da la tendencia. */
  deltaPrevDay: number;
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
          deltaPrevDay: price?.deltaPrevDay ?? 0,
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
  /** De esta temporada: total y las tres últimas jornadas. */
  points: number;
  form: number;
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

      const scoring = await seasonScoring(players.map((p) => p.playerId));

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
            deltaPrevDay: price?.deltaPrevDay ?? 0,
            deltaWeek: price?.deltaWeek ?? 0,
            buyoutClause: owned?.buyoutClause ?? null,
            lockedUntil: owned?.buyoutClauseLockedUntil ?? null,
            lastSeasonPoints: p.lastSeasonPoints,
            ownerName: owned ? (nameOf.get(owned.teamId) ?? null) : null,
            ppm: pointsPerMillion(
              scoring.get(p.playerId)?.points || (p.lastSeasonPoints ?? 0),
              marketValue,
            ),
            points: scoring.get(p.playerId)?.points ?? 0,
            form: scoring.get(p.playerId)?.form ?? 0,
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

/* ── Ficha de mánager ────────────────────────────────────────────────────── */

export type ManagerClauseRaise = {
  date: string;
  playerId: string;
  nickname: string;
  positionId: number;
  manualRise: number;
  cost: number;
};

export type ManagerProfile = {
  manager: LedgerRow;
  squad: SquadPlayerRow[];
  /** Sus movimientos, del más reciente al más antiguo. */
  moves: FeedRow[];
  clauseRaises: ManagerClauseRaise[];
  /**
   * Patrimonio día a día, de las fotos diarias. Es la serie por defecto, pero
   * solo crece una vez al día: recién estrenado el módulo es corta.
   */
  netWorthSeries: { date: string; value: number }[];
  /**
   * Caja tras cada movimiento, del replay del libro mayor. Es densa desde el
   * primer día porque tiene un punto por operación, no por día.
   */
  cashSeries: { date: string; value: number }[];
};

/**
 * Todo lo que se sabe de un participante, para su tarjeta.
 *
 * Se resuelve a demanda al abrir la tarjeta y no en la carga de la página: son
 * ocho mánagers y traer la plantilla y el historial de todos por si acaso
 * multiplicaría el peso de la portada para algo que casi nunca se mira.
 */
export async function getFantasyManagerProfile(
  teamId: string,
): Promise<ManagerProfile | null> {
  return safe(
    "managerProfile",
    async () => {
      const ledger = await getFantasyLedger();
      const manager = ledger.managers.find((m) => m.teamId === teamId);
      if (!manager) return null;

      const squadDate = await latestDate(fantasySquads);

      const [squadRows, players, prices, balances, raises, activity, managers] =
        await Promise.all([
          squadDate
            ? db
                .select()
                .from(fantasySquads)
                .where(
                  and(eq(fantasySquads.date, squadDate), eq(fantasySquads.teamId, teamId)),
                )
            : Promise.resolve([]),
          db.select().from(fantasyPlayers),
          priceIndex(),
          db
            .select()
            .from(fantasyBalances)
            .where(eq(fantasyBalances.teamId, teamId))
            .orderBy(fantasyBalances.date),
          db
            .select()
            .from(fantasyClauseRaises)
            .where(eq(fantasyClauseRaises.teamId, teamId))
            .orderBy(desc(fantasyClauseRaises.date)),
          db
            .select()
            .from(fantasyActivity)
            .orderBy(desc(fantasyActivity.at))
            .limit(400),
          db.select().from(fantasyManagers),
        ]);

      const playerOf = new Map(players.map((p) => [p.playerId, p]));
      const nameOf = new Map(managers.map((m) => [m.teamId, m.managerName]));

      const squad: SquadPlayerRow[] = squadRows
        .flatMap((s) => {
          const p = playerOf.get(s.playerId);
          if (!p) return [];
          const price = prices.get(s.playerId);
          return [
            {
              playerId: s.playerId,
              nickname: p.nickname,
              image: p.image,
              positionId: p.positionId,
              playerStatus: p.playerStatus,
              marketValue: price?.marketValue ?? 0,
              deltaDay: price?.deltaDay ?? 0,
              deltaPrevDay: price?.deltaPrevDay ?? 0,
              deltaWeek: price?.deltaWeek ?? 0,
              buyoutClause: s.buyoutClause,
              lockedUntil: s.buyoutClauseLockedUntil,
              lastSeasonPoints: p.lastSeasonPoints,
            },
          ];
        })
        .sort((a, b) => a.positionId - b.positionId || b.marketValue - a.marketValue);

      const moves: FeedRow[] = activity
        .filter((r) => r.fromTeamId === teamId || r.toTeamId === teamId)
        .map((r) => {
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

      const netWorthSeries = balances.map((b) => ({ date: b.date, value: b.netWorth }));

      // La caja arranca en el presupuesto de partida: sin ese punto, un mánager
      // con una sola operación saldría como una línea plana en vez de como una
      // caída, y el mínimo de la gráfica sería el propio saldo actual.
      const cashPoints = manager.history.map((h) => ({
        date: new Date(h.at * 1000).toISOString().slice(0, 10),
        value: h.balance,
      }));
      const cashSeries =
        cashPoints.length > 0
          ? [{ date: cashPoints[0].date, value: manager.initialBudget }, ...cashPoints]
          : [];

      return {
        manager,
        squad,
        moves,
        clauseRaises: raises.flatMap((r) => {
          const p = playerOf.get(r.playerId);
          if (!p) return [];
          return [
            {
              date: r.date,
              playerId: r.playerId,
              nickname: p.nickname,
              positionId: p.positionId,
              manualRise: r.manualRise,
              cost: r.cost,
            },
          ];
        }),
        netWorthSeries,
        cashSeries,
      };
    },
    null,
  );
}

/* ── Ficha de jugador ────────────────────────────────────────────────────── */

export type PlayerDetail = {
  playerId: string;
  nickname: string;
  positionId: number;
  playerStatus: string | null;
  image: string | null;
  lastSeasonPoints: number | null;
  marketValue: number;
  deltaDay: number;
  deltaWeek: number;
  /** Máximo y mínimo de toda la serie, para situar el precio de hoy. */
  peak: number;
  trough: number;
  series: { date: string; marketValue: number }[];
  weekPoints: { week: number; points: number }[];
  ownerName: string | null;
  ownerIsMe: boolean;
  buyoutClause: number | null;
  lockedUntil: number | null;
  /** Si está hoy en el mercado, a cuánto y con cuántas pujas. */
  listing: { salePrice: number | null; bids: number | null; expiresAt: number | null } | null;
};

export async function getFantasyPlayerDetail(
  playerId: string,
): Promise<PlayerDetail | null> {
  return safe(
    "playerDetail",
    async () => {
      const [player] = await db
        .select()
        .from(fantasyPlayers)
        .where(eq(fantasyPlayers.playerId, playerId));
      if (!player) return null;

      const [series, points, prices, managers] = await Promise.all([
        getFantasyPriceSeries(playerId),
        db
          .select({ week: fantasyPoints.week, points: fantasyPoints.points })
          .from(fantasyPoints)
          .where(eq(fantasyPoints.playerId, playerId))
          .orderBy(fantasyPoints.week),
        priceIndex(),
        db.select().from(fantasyManagers),
      ]);

      const squadDate = await latestDate(fantasySquads);
      const marketDate = await latestDate(fantasyMarket);

      const owned = squadDate
        ? (
            await db
              .select()
              .from(fantasySquads)
              .where(
                and(eq(fantasySquads.date, squadDate), eq(fantasySquads.playerId, playerId)),
              )
          )[0]
        : undefined;

      const listed = marketDate
        ? (
            await db
              .select()
              .from(fantasyMarket)
              .where(
                and(eq(fantasyMarket.date, marketDate), eq(fantasyMarket.playerId, playerId)),
              )
          )[0]
        : undefined;

      const owner = owned ? managers.find((m) => m.teamId === owned.teamId) : undefined;
      const price = prices.get(playerId);
      const values = series.map((s) => s.marketValue);

      return {
        playerId,
        nickname: player.nickname,
        positionId: player.positionId,
        playerStatus: player.playerStatus,
        image: player.image,
        lastSeasonPoints: player.lastSeasonPoints,
        marketValue: price?.marketValue ?? values[values.length - 1] ?? 0,
        deltaDay: price?.deltaDay ?? 0,
        deltaWeek: price?.deltaWeek ?? 0,
        peak: values.length ? Math.max(...values) : 0,
        trough: values.length ? Math.min(...values) : 0,
        series,
        weekPoints: points,
        ownerName: owner?.managerName ?? null,
        ownerIsMe: owner?.isMe ?? false,
        buyoutClause: owned?.buyoutClause ?? null,
        lockedUntil: owned?.buyoutClauseLockedUntil ?? null,
        listing: listed
          ? { salePrice: listed.salePrice, bids: listed.bids, expiresAt: listed.expiresAt }
          : null,
      };
    },
    null,
  );
}

/* ── Qué cambió desde ayer ───────────────────────────────────────────────── */

export type ChangeRow = {
  playerId: string;
  nickname: string;
  positionId: number;
  detail: string;
  amount: number;
};

export type ChangesView = {
  from: string | null;
  to: string | null;
  risers: ChangeRow[];
  fallers: ChangeRow[];
  clauseRaises: ChangeRow[];
  newListings: ChangeRow[];
  moves: ChangeRow[];
};

const EMPTY_CHANGES: ChangesView = {
  from: null,
  to: null,
  risers: [],
  fallers: [],
  clauseRaises: [],
  newListings: [],
  moves: [],
};

/**
 * Lo que ha cambiado entre las dos últimas fotos.
 *
 * Guardar instantáneas diarias y no compararlas nunca sería desperdiciarlas: el
 * valor de un archivo está en la diferencia. Esto contesta a la única pregunta
 * que se hace uno al abrir la app por la mañana — qué ha pasado mientras no
 * miraba.
 */
export async function getFantasyChanges(topN = 5): Promise<ChangesView> {
  return safe(
    "changes",
    async () => {
      const dates = await db
        .selectDistinct({ date: fantasyPrices.date })
        .from(fantasyPrices)
        .orderBy(desc(fantasyPrices.date))
        .limit(2);
      if (dates.length < 2) return EMPTY_CHANGES;

      const [to, from] = [dates[0].date, dates[1].date];

      const [players, todayPrices, prevPrices] = await Promise.all([
        db.select().from(fantasyPlayers),
        db.select().from(fantasyPrices).where(eq(fantasyPrices.date, to)),
        db.select().from(fantasyPrices).where(eq(fantasyPrices.date, from)),
      ]);

      const playerOf = new Map(players.map((p) => [p.playerId, p]));
      const prevPrice = new Map(prevPrices.map((p) => [p.playerId, p.marketValue]));

      const row = (playerId: string, detail: string, amount: number): ChangeRow[] => {
        const p = playerOf.get(playerId);
        if (!p) return [];
        return [{ playerId, nickname: p.nickname, positionId: p.positionId, detail, amount }];
      };

      const moved = todayPrices
        .flatMap((t) => {
          const before = prevPrice.get(t.playerId);
          if (before == null) return [];
          const delta = t.marketValue - before;
          return delta === 0 ? [] : [{ playerId: t.playerId, delta }];
        })
        .sort((a, b) => b.delta - a.delta);

      const risers = moved.slice(0, topN).flatMap((m) => row(m.playerId, "sube", m.delta));
      const fallers = moved
        .slice(-topN)
        .reverse()
        .flatMap((m) => row(m.playerId, "baja", m.delta));

      // Las plantillas y el mercado pueden tener fechas distintas de los
      // precios, así que se comparan contra sus propias dos últimas fotos.
      const squadDates = await db
        .selectDistinct({ date: fantasySquads.date })
        .from(fantasySquads)
        .orderBy(desc(fantasySquads.date))
        .limit(2);

      const clauseRaises: ChangeRow[] = [];
      const moves: ChangeRow[] = [];

      if (squadDates.length === 2) {
        const [sqTo, sqFrom] = [squadDates[0].date, squadDates[1].date];
        const [now_, before] = await Promise.all([
          db.select().from(fantasySquads).where(eq(fantasySquads.date, sqTo)),
          db.select().from(fantasySquads).where(eq(fantasySquads.date, sqFrom)),
        ]);
        const managers = await db.select().from(fantasyManagers);
        const nameOf = new Map(managers.map((m) => [m.teamId, m.managerName]));
        const beforeOf = new Map(before.map((s) => [s.playerId, s]));

        // Los refuerzos NO se calculan comparando cláusulas a pelo: la mayoría
        // de las subidas son automáticas —la cláusula sigue al precio— y no
        // cuestan nada. Solo se listan los que la ingesta ha confirmado como
        // pagados, y se muestra el coste, no la subida.
        const paid = await db
          .select()
          .from(fantasyClauseRaises)
          .where(eq(fantasyClauseRaises.date, sqTo));
        for (const r of paid) {
          clauseRaises.push(
            ...row(
              r.playerId,
              `${nameOf.get(r.teamId) ?? "alguien"} pagó por reforzarla`,
              r.cost,
            ),
          );
        }

        for (const s of now_) {
          const prev = beforeOf.get(s.playerId);
          if (!prev) continue;
          if (s.teamId !== prev.teamId) {
            moves.push(
              ...row(
                s.playerId,
                `${nameOf.get(prev.teamId) ?? "?"} → ${nameOf.get(s.teamId) ?? "?"}`,
                0,
              ),
            );
          }
        }
      }

      // Los cinco del escaparate del juego que más han subido hoy: son los que
      // se fichan sin negociar con nadie, y la subida del día es la señal de
      // que hay demanda. Se excluye lo que ponen en venta los mánagers, que es
      // otra decisión con su negociación detrás.
      const newListings: ChangeRow[] = [];
      const marketDate = await latestDate(fantasyMarket);
      if (marketDate) {
        const [listed, owners] = await Promise.all([
          db.select().from(fantasyMarket).where(eq(fantasyMarket.date, marketDate)),
          squadDates.length
            ? db.select().from(fantasySquads).where(eq(fantasySquads.date, squadDates[0].date))
            : Promise.resolve([]),
        ]);
        // El listado de mercado no dice quién vende: si nadie lo tiene en su
        // plantilla, lo vende el juego.
        const owned = new Set(owners.map((s) => s.playerId));

        const priceToday = new Map(todayPrices.map((p) => [p.playerId, p.marketValue]));

        newListings.push(
          ...listed
            .filter((m) => !owned.has(m.playerId))
            .map((m) => {
              const before = prevPrice.get(m.playerId);
              const now_ = priceToday.get(m.playerId);
              return {
                playerId: m.playerId,
                rise: before != null && now_ != null ? now_ - before : 0,
              };
            })
            .sort((a, b) => b.rise - a.rise)
            .slice(0, topN)
            .flatMap((m) => row(m.playerId, "sube hoy", m.rise)),
        );
      }

      clauseRaises.sort((a, b) => b.amount - a.amount);

      return { from, to, risers, fallers, clauseRaises, newListings, moves };
    },
    EMPTY_CHANGES,
  );
}

/* ── Radar defensivo ─────────────────────────────────────────────────────── */

export type ExposedPlayer = {
  playerId: string;
  nickname: string;
  positionId: number;
  buyoutClause: number;
  marketValue: number;
  /** Lo que la cláusula pide de más sobre lo que vale: el colchón que te protege. */
  gap: number;
  /** Subida de hoy y de la semana: si el precio corre, el colchón se encoge. */
  deltaDay: number;
  deltaWeek: number;
  lockedUntil: number | null;
  unlocked: boolean;
  /** Mánagers rivales con caja suficiente para pagar esa cláusula. */
  threats: string[];
};

export type RiskView = {
  players: ExposedPlayer[];
  /** Rival con más caja, que es el que más miedo debe dar. */
  richestRival: { name: string; cash: number } | null;
  date: string | null;
};

/**
 * Quién puede llevarse a tus jugadores y con cuánto dinero.
 *
 * Es la mitad defensiva del módulo, y solo es posible porque la caja de los
 * rivales está reconstruida: la app oficial no la enseña, así que nadie más en
 * la liga puede hacer esta cuenta.
 */
export async function getFantasyRisk(): Promise<RiskView> {
  return safe(
    "risk",
    async () => {
      const date = await latestDate(fantasySquads);
      if (!date) return { players: [], richestRival: null, date: null };

      const [ledger, squad, players, prices] = await Promise.all([
        getFantasyLedger(),
        db.select().from(fantasySquads).where(eq(fantasySquads.date, date)),
        db.select().from(fantasyPlayers),
        priceIndex(),
      ]);

      const myTeamId = ledger.myTeamId;
      if (!myTeamId) return { players: [], richestRival: null, date };

      const rivals = ledger.managers
        .filter((m) => m.teamId !== myTeamId)
        .sort((a, b) => b.cash - a.cash);
      const playerOf = new Map(players.map((p) => [p.playerId, p]));
      const nowSec = Math.floor(Date.now() / 1000);

      const mine = squad.filter((s) => s.teamId === myTeamId && s.buyoutClause != null);

      const rows: ExposedPlayer[] = mine.flatMap((s) => {
        const p = playerOf.get(s.playerId);
        if (!p) return [];
        const clause = s.buyoutClause as number;
        const price = prices.get(s.playerId);
        const marketValue = price?.marketValue ?? 0;
        const locked = s.buyoutClauseLockedUntil != null && s.buyoutClauseLockedUntil > nowSec;
        return [
          {
            playerId: s.playerId,
            nickname: p.nickname,
            positionId: p.positionId,
            buyoutClause: clause,
            marketValue,
            gap: marketValue ? clause - marketValue : 0,
            deltaDay: price?.deltaDay ?? 0,
            deltaWeek: price?.deltaWeek ?? 0,
            lockedUntil: s.buyoutClauseLockedUntil,
            unlocked: !locked,
            threats: rivals.filter((r) => r.cash >= clause).map((r) => r.managerName),
          },
        ];
      });

      /**
       * Por reloj: primero los que ya están expuestos y después los demás por
       * orden de apertura.
       *
       * Antes mandaba el número de amenazas, y era la ordenación equivocada para
       * lo que se hace con esta tabla: decidir a cuál reforzarle la cláusula
       * *hoy*. Lo que aprieta es el plazo — un jugador con cuatro rivales que
       * puedan pagarlo pero blindado seis días no exige nada esta tarde. Entre
       * los que empatan en plazo sí decide el peligro.
       */
      rows.sort(
        (a, b) =>
          Number(b.unlocked) - Number(a.unlocked) ||
          (a.lockedUntil ?? 0) - (b.lockedUntil ?? 0) ||
          b.threats.length - a.threats.length ||
          a.buyoutClause - b.buyoutClause,
      );

      const richest = rivals[0];
      return {
        players: rows,
        richestRival: richest ? { name: richest.managerName, cash: richest.cash } : null,
        date,
      };
    },
    { players: [], richestRival: null, date: null },
  );
}
