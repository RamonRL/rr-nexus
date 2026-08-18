import "server-only";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLog,
  fantasyActivity,
  fantasyBalances,
  fantasyClauseRaises,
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
  type ActivityItem,
  fantasyLeagueId,
  fetchActivityPage,
  fetchCurrentWeek,
  fetchLeagues,
  fetchMarket,
  fetchPlayers,
  fetchPriceHistory,
  fetchStanding,
  fetchWeekStats,
  fetchTeam,
} from "@/lib/bridges/fantasy";
import { getFantasyLedger } from "@/db/fantasy-queries";
import {
  ACTIVITY,
  classifyClauseChange,
  type LedgerEvent,
  replayLedger,
  totalEarned,
  totalSpent,
} from "@/lib/fantasy";
import { dayStartSeconds, today } from "@/lib/today";

/**
 * La captura diaria de LaLiga Fantasy.
 *
 * El módulo entero existe porque la API **no recuerda**: sirve el estado de hoy
 * y punto. El precio de ayer, la cláusula de anteayer o el movimiento de la
 * semana pasada no se pueden pedir después. Lo que no se archive el día que
 * pasa, se pierde.
 *
 * Todas las escrituras son idempotentes por clave natural, así que capturar dos
 * veces seguidas no duplica nada y reintentar es gratis.
 */

/** Presupuesto de partida por defecto. Ver la nota larga en `syncManagers`. */
const DEFAULT_BUDGET = 100_000_000;

/** Páginas de actividad a recorrer como mucho. Es un tope de seguridad. */
const MAX_ACTIVITY_PAGES = 40;

export type SyncKind =
  | "balances"
  | "clauses"
  | "points"
  | "managers"
  | "activity"
  | "players"
  | "prices"
  | "squads"
  | "market"
  | "standings";

export type SyncOutcome = {
  kind: SyncKind;
  ok: boolean;
  rows: number;
  detail?: string;
};

/**
 * Cuántas filas van en cada `INSERT`.
 *
 * Esto no es una micro-optimización, es la diferencia entre funcionar y no
 * funcionar: en local la base es un fichero y da igual escribir de una en una,
 * pero en producción es Turso y **cada sentencia es un viaje de red**. Insertar
 * los 688 jugadores uno a uno agotaba el minuto que aguanta una función de
 * Vercel; en lotes de cien son siete sentencias.
 *
 * Cien filas por sentencia deja el número de parámetros muy por debajo del tope
 * de SQLite aun con las tablas más anchas.
 */
const CHUNK = 100;

/** Parte una lista en lotes y los ejecuta en orden. */
async function inChunks<T>(rows: T[], run: (chunk: T[]) => Promise<unknown>): Promise<void> {
  for (let i = 0; i < rows.length; i += CHUNK) {
    await run(rows.slice(i, i + CHUNK));
  }
}

/** Epoch en segundos de una fecha ISO del API. `null` si no la hay. */
function epoch(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

async function record(outcome: SyncOutcome): Promise<SyncOutcome> {
  try {
    await db
      .insert(fantasySync)
      .values({
        kind: outcome.kind,
        ok: outcome.ok,
        rows: outcome.rows,
        detail: outcome.detail ?? null,
        syncedAt: Math.floor(Date.now() / 1000),
      })
      .onConflictDoUpdate({
        target: fantasySync.kind,
        set: {
          ok: outcome.ok,
          rows: outcome.rows,
          detail: outcome.detail ?? null,
          syncedAt: Math.floor(Date.now() / 1000),
        },
      });
  } catch {
    // Que falle el sello de sincronización no puede tumbar la captura.
  }
  return outcome;
}

/* ── Mánagers ────────────────────────────────────────────────────────────── */

/**
 * Los participantes de la liga, desde la clasificación.
 *
 * Sobre el presupuesto inicial: **no se puede leer el de los demás.** La API
 * devuelve 403 al pedir el saldo de un equipo ajeno y manda `teamMoney: null`
 * en la clasificación. Así que se asume el de partida del juego para todos y se
 * corrige el propio, que sí se conoce. Solo afecta al valor absoluto de la caja
 * reconstruida; los movimientos, que son lo que de verdad se sigue, son exactos.
 *
 * El presupuesto solo se escribe al dar de alta al mánager: si algún día se
 * ajusta a mano, una captura posterior no lo pisa.
 */
export async function syncManagers(leagueId: string): Promise<SyncOutcome> {
  const standing = await fetchStanding(leagueId);
  if (!standing.ok) {
    return record({ kind: "managers", ok: false, rows: 0, detail: standing.reason });
  }

  // Mi propio equipo y mi saldo real solo llegan por el listado de ligas.
  const leagues = await fetchLeagues();
  const mine = leagues.ok
    ? leagues.leagues.find((l) => String(l.id) === String(leagueId))
    : undefined;
  const myTeamId = mine?.team?.id != null ? String(mine.team.id) : null;

  let rows = 0;
  for (const row of standing.standing) {
    const team = row.team;
    if (!team?.id) continue;
    const isMe = myTeamId != null && String(team.id) === myTeamId;

    await db
      .insert(fantasyManagers)
      .values({
        teamId: String(team.id),
        managerId: team.managerId != null ? String(team.managerId) : null,
        managerName: team.manager?.managerName ?? "—",
        teamName: team.manager?.managerName ?? null,
        initialBudget: isMe ? (mine?.team?.money ?? DEFAULT_BUDGET) : DEFAULT_BUDGET,
        isMe,
      })
      .onConflictDoUpdate({
        target: fantasyManagers.teamId,
        set: {
          managerName: team.manager?.managerName ?? "—",
          managerId: team.managerId != null ? String(team.managerId) : null,
          isMe,
          updatedAt: Math.floor(Date.now() / 1000),
        },
      });
    rows += 1;
  }

  return record({ kind: "managers", ok: true, rows });
}

/* ── El libro mayor ──────────────────────────────────────────────────────── */

/**
 * Normaliza un item del feed a la invariante del replay: `fromTeamId` es quien
 * suelta al jugador y cobra, `toTeamId` quien lo recibe y paga.
 *
 * Solo se han podido observar en vivo los items de alta en la liga, porque la
 * temporada no ha empezado. Los campos de los tipos con dinero se leen de forma
 * defensiva probando los nombres plausibles, y **el item entero se archiva en
 * crudo**: si el mapeo resulta estar incompleto, se corrige y se recalcula sobre
 * lo ya guardado sin tener que recapturar un histórico que ya no existiría.
 */
function normalizeActivity(
  item: ActivityItem,
  managersByUserId: Map<string, string>,
  /**
   * Quién tenía a cada jugador **antes** de estos movimientos, de la última
   * foto de plantilla. Es lo que permite saber, en una operación entre dos
   * mánagers, cuál de los dos suelta al jugador — sin adivinarlo.
   */
  previousOwnerOf: Map<string, string>,
): {
  at: number;
  fromTeamId: string | null;
  toTeamId: string | null;
  playerId: string | null;
  amount: number | null;
} {
  const pick = (...keys: string[]): unknown => {
    for (const k of keys) {
      const v = item[k];
      if (v !== undefined && v !== null) return v;
    }
    return null;
  };

  const toNum = (v: unknown): number | null => {
    if (v == null) return null;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : null;
  };

  const teamOf = (userId: unknown): string | null => {
    if (userId == null) return null;
    return managersByUserId.get(String(userId)) ?? null;
  };

  const amount = toNum(pick("amount", "money", "price", "salePrice", "buyoutClause"));
  const playerRaw = pick("playerMasterId", "playerId", "playerMaster");
  const playerId =
    playerRaw && typeof playerRaw === "object"
      ? String((playerRaw as { id?: unknown }).id ?? "")
      : playerRaw != null
        ? String(playerRaw)
        : null;

  // `user1Id` es el protagonista del evento; `user2Id`, la contraparte.
  const user1 = teamOf(pick("user1Id"));
  const user2 = teamOf(pick("user2Id"));

  let fromTeamId: string | null = null;
  let toTeamId: string | null = null;

  switch (item.activityTypeId) {
    case ACTIVITY.COMPRA:
    case ACTIVITY.FICHAJE:
    case ACTIVITY.CLAUSULA: {
      // Normalmente el protagonista se lleva al jugador y paga. Pero una
      // operación entre dos mánagers puede llegar **como dos eventos**, cada
      // uno con solo su protagonista: si en los dos se diera por comprador a
      // `user1`, se cobraría dos veces y nadie cobraría.
      //
      // Quien tenía al jugador es quien lo suelta, y eso lo sabe la foto de
      // plantilla del día anterior. La contraparte solo se rellena si el propio
      // evento la trae: inventarla duplicaría el apunte cuando llegue el
      // segundo evento.
      const previousOwner = playerId ? (previousOwnerOf.get(playerId) ?? null) : null;
      const user1Sells = previousOwner != null && user1 != null && previousOwner === user1;

      if (user1Sells) {
        fromTeamId = user1;
        toTeamId = user2;
      } else {
        toTeamId = user1;
        fromTeamId = user2;
      }
      break;
    }
    case ACTIVITY.VENTA:
      // El protagonista suelta al jugador: cobra.
      fromTeamId = user1;
      toTeamId = user2;
      break;
    case ACTIVITY.PREMIO:
      // Sin jugador de por medio: el premio lo cobra el protagonista, y el
      // replay trata este tipo aparte justo por eso.
      toTeamId = user1;
      break;
    default:
      toTeamId = user1;
      break;
  }

  return {
    at: epoch(item.createdAt) ?? Math.floor(Date.now() / 1000),
    fromTeamId,
    toTeamId,
    playerId: playerId || null,
    amount,
  };
}

/**
 * Recorre el feed de actividad y archiva lo que no se tenga.
 *
 * Para de paginar cuando una página llega vacía o cuando **todos** sus items ya
 * estaban guardados: en régimen normal eso significa una sola página por
 * captura, y en la primera recorre el histórico entero.
 */
export async function syncActivity(leagueId: string): Promise<SyncOutcome> {
  const managers = await db.select().from(fantasyManagers);
  const byUserId = new Map<string, string>();
  for (const m of managers) {
    if (m.managerId) byUserId.set(m.managerId, m.teamId);
  }

  // Los dueños de la foto más reciente. Esta función corre **antes** de
  // capturar las plantillas de hoy a propósito: así lo que hay en la base es
  // el reparto previo a los movimientos que se están archivando.
  const lastSquadDate = (
    await db.select({ date: sql<string>`max(${fantasySquads.date})` }).from(fantasySquads)
  )[0]?.date;

  const previousOwnerOf = new Map<string, string>();
  if (lastSquadDate) {
    const owners = await db
      .select({ playerId: fantasySquads.playerId, teamId: fantasySquads.teamId })
      .from(fantasySquads)
      .where(eq(fantasySquads.date, lastSquadDate));
    for (const o of owners) previousOwnerOf.set(o.playerId, o.teamId);
  }

  let inserted = 0;
  let pages = 0;

  for (let index = 0; index < MAX_ACTIVITY_PAGES; index += 1) {
    const page = await fetchActivityPage(leagueId, index);
    if (!page.ok) {
      return record({
        kind: "activity",
        ok: false,
        rows: inserted,
        detail: page.reason,
      });
    }
    if (page.items.length === 0) break;
    pages += 1;

    // Qué items de esta página ya teníamos. Hay que preguntarlo ANTES de
    // escribir: con `onConflictDoUpdate` toda fila cuenta como afectada, así
    // que contar por el resultado del insert daría siempre "nueva" y la
    // paginación no pararía nunca.
    const keys = page.items.map((i) => `${i.id}:0`);
    const known = new Set(
      (
        await db
          .select({ key: fantasyActivity.eventKey })
          .from(fantasyActivity)
          .where(inArray(fantasyActivity.eventKey, keys))
      ).map((r) => r.key),
    );

    let fresh = 0;
    for (const item of page.items) {
      // El sufijo deja sitio a items con varias operaciones, que es como los
      // sirve el feed de otras plataformas y podría estrenar esta.
      const eventKey = `${item.id}:0`;
      const norm = normalizeActivity(item, byUserId, previousOwnerOf);

      await db
        .insert(fantasyActivity)
        .values({
          eventKey,
          at: norm.at,
          activityTypeId: item.activityTypeId,
          fromTeamId: norm.fromTeamId,
          toTeamId: norm.toTeamId,
          playerId: norm.playerId,
          amount: norm.amount,
          raw: JSON.stringify(item),
        })
        // Se refresca el crudo por si el API enriquece un evento a posteriori,
        // pero la fila nunca se duplica.
        .onConflictDoUpdate({
          target: fantasyActivity.eventKey,
          set: { raw: JSON.stringify(item), amount: norm.amount },
        });

      if (!known.has(eventKey)) fresh += 1;
    }
    inserted += fresh;

    // Página entera ya conocida: no hay nada más atrás que no tengamos.
    if (fresh === 0) break;
  }

  return record({
    kind: "activity",
    ok: true,
    rows: inserted,
    detail: `${pages} páginas`,
  });
}

/* ── Catálogo y precios ──────────────────────────────────────────────────── */

/**
 * Catálogo y foto de precios del día, en **una sola petición**.
 *
 * El endpoint por jugador sirve la serie histórica completa, pero son casi
 * setecientas llamadas; el catálogo trae el precio de hoy de todos de golpe y
 * es lo único que hace falta para no perder el día.
 */
export async function syncPlayersAndPrices(): Promise<SyncOutcome[]> {
  const result = await fetchPlayers();
  if (!result.ok) {
    return [
      await record({ kind: "players", ok: false, rows: 0, detail: result.reason }),
      await record({ kind: "prices", ok: false, rows: 0, detail: result.reason }),
    ];
  }

  const date = today();

  const playerRows = result.players.map((p) => ({
    playerId: p.playerId,
    nickname: p.nickname,
    positionId: p.positionId,
    teamId: p.teamId,
    image: p.image,
    playerStatus: p.playerStatus,
    lastSeasonPoints: p.lastSeasonPoints,
  }));

  await inChunks(playerRows, (chunk) =>
    db
      .insert(fantasyPlayers)
      .values(chunk)
      .onConflictDoUpdate({
        target: fantasyPlayers.playerId,
        set: {
          nickname: sql`excluded.nickname`,
          positionId: sql`excluded.position_id`,
          teamId: sql`excluded.team_id`,
          image: sql`excluded.image`,
          playerStatus: sql`excluded.player_status`,
          lastSeasonPoints: sql`excluded.last_season_points`,
          updatedAt: sql`(unixepoch())`,
        },
      }),
  );

  const priceRows = result.players
    .filter((p) => p.marketValue > 0)
    .map((p) => ({ playerId: p.playerId, date, marketValue: p.marketValue, bids: null }));

  await inChunks(priceRows, (chunk) =>
    db
      .insert(fantasyPrices)
      .values(chunk)
      .onConflictDoUpdate({
        target: [fantasyPrices.playerId, fantasyPrices.date],
        set: { marketValue: sql`excluded.market_value` },
      }),
  );

  return [
    await record({ kind: "players", ok: true, rows: playerRows.length }),
    await record({ kind: "prices", ok: true, rows: priceRows.length }),
  ];
}

/**
 * Siembra el histórico de precios desde el endpoint público por jugador.
 *
 * La captura diaria solo puede guardar el precio de hoy, así que un módulo
 * recién estrenado nace sin ninguna variación que enseñar: todas las columnas
 * de subida y bajada saldrían vacías hasta pasada una semana. Este endpoint
 * sirve la serie completa desde el principio de temporada, y con una pasada el
 * módulo arranca ya con contexto.
 *
 * Es caro —una petición por jugador— así que **no va en el cron**: se dispara a
 * mano una vez. Se lanza en tandas para no encadenar setecientas peticiones
 * secuenciales ni disparar el rate limit del API, que responde 429.
 *
 * Se puede trocear con `offset` y `limit` porque la pasada entera ronda los 80
 * segundos y una función de Vercel se corta antes: en producción hay que pedirlo
 * por partes, y por eso el resultado dice siempre dónde se quedó.
 */
/** Cuántos días del histórico se reescriben en cada pasada. */
const HISTORY_DAYS = 6;

/**
 * Margen para las fotos de plantilla anteriores a `price_at_capture`.
 *
 * Medido sobre los datos reales: el precio cerrado del día va en torno a medio
 * punto porcentual por detrás del que el juego servía a la hora de la captura.
 * Un dos por ciento absorbe ese ruido de sobra y sigue dejando ver cualquier
 * refuerzo de verdad, que sube la cláusula en pasos del orden del diez por
 * ciento. Con el precio de la misma lectura este margen es cero.
 */
const LEGACY_PRICE_DRIFT = 0.02;

/**
 * Reescribe el precio de los últimos días con el histórico oficial del juego,
 * para los jugadores que mueven dinero: los de alguna plantilla y los del
 * mercado.
 *
 * Existe porque el precio que sirve el catálogo es el de **este instante**, y la
 * captura nocturna a veces llega antes de que el juego cierre el día. Cuando eso
 * pasa, la fila del día se queda con el valor de la víspera y la mentira se
 * propaga: la subida diaria del equipo aparece como el acumulado de dos días, y
 * la cláusula —que el juego sí había actualizado— parece un refuerzo pagado.
 *
 * El endpoint `player/{id}/market-value` no tiene ese problema: da la serie
 * cerrada, un valor por día. No se usa para todo el catálogo porque es una
 * petición por jugador; para los ciento y pico que importan cuesta unos segundos
 * y deja la contabilidad apoyada en la fuente buena.
 */
export async function refreshTrackedPrices(): Promise<SyncOutcome> {
  const [squadDate] = await db
    .select({ date: sql<string | null>`max(${fantasySquads.date})` })
    .from(fantasySquads);
  const [marketDate] = await db
    .select({ date: sql<string | null>`max(${fantasyMarket.date})` })
    .from(fantasyMarket);

  const ids = new Set<string>();
  if (squadDate?.date) {
    const rows = await db
      .select({ playerId: fantasySquads.playerId })
      .from(fantasySquads)
      .where(eq(fantasySquads.date, squadDate.date));
    for (const r of rows) ids.add(r.playerId);
  }
  if (marketDate?.date) {
    const rows = await db
      .select({ playerId: fantasyMarket.playerId })
      .from(fantasyMarket)
      .where(eq(fantasyMarket.date, marketDate.date));
    for (const r of rows) ids.add(r.playerId);
  }

  if (ids.size === 0) {
    return record({ kind: "prices", ok: true, rows: 0, detail: "sin jugadores que seguir" });
  }

  // Solo la cola de la serie: reescribir la temporada entera de cada jugador
  // serían miles de filas por noche para corregir, como mucho, los últimos días.
  const cut = new Date(`${today()}T12:00:00Z`);
  cut.setUTCDate(cut.getUTCDate() - HISTORY_DAYS);
  const from = cut.toISOString().slice(0, 10);

  const list = [...ids];
  let rows = 0;
  let failed = 0;

  for (let i = 0; i < list.length; i += 8) {
    const results = await Promise.all(
      list.slice(i, i + 8).map(async (playerId) => ({
        playerId,
        result: await fetchPriceHistory(playerId),
      })),
    );

    const points = results.flatMap(({ playerId, result }) => {
      if (!result.ok) {
        failed += 1;
        return [];
      }
      return result.history
        .filter((p) => p.date >= from)
        .map((p) => ({ playerId, date: p.date, marketValue: p.marketValue, bids: p.bids }));
    });

    await inChunks(points, (chunk) =>
      db
        .insert(fantasyPrices)
        .values(chunk)
        .onConflictDoUpdate({
          target: [fantasyPrices.playerId, fantasyPrices.date],
          set: { marketValue: sql`excluded.market_value` },
        }),
    );
    rows += points.length;
  }

  return record({
    kind: "prices",
    ok: failed < list.length,
    rows,
    detail: `histórico de ${list.length} jugadores${failed ? ` · ${failed} sin serie` : ""}`,
  });
}

export async function backfillPriceHistory({
  batchSize = 8,
  offset = 0,
  limit,
}: { batchSize?: number; offset?: number; limit?: number } = {}): Promise<
  SyncOutcome & { nextOffset: number | null }
> {
  const catalog = await fetchPlayers();
  if (!catalog.ok) {
    return {
      ...(await record({ kind: "prices", ok: false, rows: 0, detail: catalog.reason })),
      nextOffset: null,
    };
  }

  const all = catalog.players.map((p) => p.playerId);
  const end = limit != null ? Math.min(all.length, offset + limit) : all.length;
  const ids = all.slice(offset, end);
  let rows = 0;
  let failed = 0;

  for (let i = 0; i < ids.length; i += batchSize) {
    const batch = ids.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (playerId) => ({
        playerId,
        result: await fetchPriceHistory(playerId),
      })),
    );

    const points = results.flatMap(({ playerId, result }) => {
      if (!result.ok) {
        failed += 1;
        return [];
      }
      return result.history.map((point) => ({
        playerId,
        date: point.date,
        marketValue: point.marketValue,
        bids: point.bids,
      }));
    });

    await inChunks(points, (chunk) =>
      db
        .insert(fantasyPrices)
        .values(chunk)
        .onConflictDoUpdate({
          target: [fantasyPrices.playerId, fantasyPrices.date],
          set: { marketValue: sql`excluded.market_value`, bids: sql`excluded.bids` },
        }),
    );
    rows += points.length;
  }

  const nextOffset = end < all.length ? end : null;

  return {
    ...(await record({
      kind: "prices",
      ok: failed < ids.length || ids.length === 0,
      rows,
      detail:
        `histórico ${offset}–${end} de ${all.length}` +
        (failed ? ` · ${failed} sin serie` : "") +
        (nextOffset ? ` · sigue en ${nextOffset}` : " · completo"),
    })),
    nextOffset,
  };
}

/* ── Plantillas y cláusulas ──────────────────────────────────────────────── */

/**
 * Foto diaria de todas las plantillas de la liga, con la cláusula de cada
 * jugador y su fecha de desbloqueo.
 *
 * La API no expone las cláusulas como recurso propio: hay que recorrer equipo
 * por equipo. Son pocas peticiones — una por participante — y es lo que
 * alimenta la pantalla de clausulazos.
 */
export async function syncSquads(leagueId: string): Promise<SyncOutcome> {
  const managers = await db.select().from(fantasyManagers);
  if (managers.length === 0) {
    return record({
      kind: "squads",
      ok: false,
      rows: 0,
      detail: "sin mánagers: hay que sincronizarlos antes",
    });
  }

  const date = today();
  const failed: string[] = [];
  const squadRows: (typeof fantasySquads.$inferInsert)[] = [];

  // Las plantillas se piden en paralelo: son una petición por participante y
  // encadenarlas era la mitad del tiempo de la captura.
  const teams = await Promise.all(
    managers.map(async (m) => ({ manager: m, result: await fetchTeam(leagueId, m.teamId) })),
  );

  for (const { manager, result } of teams) {
    if (!result.ok) {
      // Un equipo que falla no puede tumbar la captura de los demás.
      failed.push(manager.managerName);
      continue;
    }
    for (const p of result.team.players ?? []) {
      const playerId = p.playerMaster?.id;
      if (!playerId) continue;
      squadRows.push({
        date,
        playerId: String(playerId),
        teamId: manager.teamId,
        buyoutClause: p.buyoutClause ?? null,
        buyoutClauseLockedUntil: epoch(p.buyoutClauseLockedEndTime),
        // Viene en la misma respuesta que la cláusula: es el precio contra el
        // que el juego la está calculando ahora mismo.
        priceAtCapture: p.playerMaster?.marketValue ?? null,
      });
    }
  }

  await inChunks(squadRows, (chunk) =>
    db
      .insert(fantasySquads)
      .values(chunk)
      .onConflictDoUpdate({
        target: [fantasySquads.date, fantasySquads.playerId],
        set: {
          teamId: sql`excluded.team_id`,
          buyoutClause: sql`excluded.buyout_clause`,
          buyoutClauseLockedUntil: sql`excluded.buyout_clause_locked_until`,
          priceAtCapture: sql`excluded.price_at_capture`,
        },
      }),
  );

  /**
   * Lo mismo con las plantillas: un jugador vendido al mercado desaparece de
   * todas ellas, y si no se borra su fila del día sigue contando en el valor de
   * plantilla y apareciendo como objetivo de cláusula de un dueño que ya no lo
   * tiene. Solo se limpia si la captura de **todos** los equipos ha ido bien: si
   * falló uno, sus jugadores faltarían del payload y se borrarían por error.
   */
  let removed = 0;
  if (failed.length === 0) {
    const live = new Set(squadRows.map((r) => r.playerId));
    const stored = await db
      .select({ playerId: fantasySquads.playerId })
      .from(fantasySquads)
      .where(eq(fantasySquads.date, date));
    const gone = stored.filter((s) => !live.has(s.playerId)).map((s) => s.playerId);
    removed = gone.length;

    await inChunks(gone, (chunk) =>
      db
        .delete(fantasySquads)
        .where(and(eq(fantasySquads.date, date), inArray(fantasySquads.playerId, chunk))),
    );
  }

  const rows = squadRows.length;

  return record({
    kind: "squads",
    ok: failed.length < managers.length,
    rows,
    detail:
      failed.length > 0
        ? `sin datos de: ${failed.join(", ")}`
        : removed > 0
          ? `${removed} salieron de la liga`
          : undefined,
  });
}

/* ── Refuerzos de cláusula ───────────────────────────────────────────────── */

/**
 * Detecta quién ha pagado por subir una cláusula, comparando las dos últimas
 * fotos de plantilla.
 *
 * Es la única vía: el juego no emite ningún evento cuando alguien refuerza. Y
 * hay que separarlo de la subida automática con cuidado, porque cobrar de más
 * a un rival descuadra su saldo para el resto de la temporada.
 *
 * Se recorre **todas** las parejas de fotos consecutivas y no solo las dos
 * últimas, para que una recaptura o un día perdido no deje un refuerzo sin
 * detectar. Es idempotente por `(date, playerId)`.
 */
export async function syncClauseRaises(): Promise<SyncOutcome> {
  const dates = (
    await db
      .selectDistinct({ date: fantasySquads.date })
      .from(fantasySquads)
      .orderBy(fantasySquads.date)
  ).map((r) => r.date);

  if (dates.length < 2) {
    return record({
      kind: "clauses",
      ok: true,
      rows: 0,
      detail: "hacen falta dos fotos para comparar",
    });
  }

  const snapshot = async (date: string) =>
    db
      .select({
        playerId: fantasySquads.playerId,
        teamId: fantasySquads.teamId,
        clause: fantasySquads.buyoutClause,
        // El precio de la misma lectura manda; el cerrado del día es la red
        // para las fotos archivadas antes de que se guardara aquel.
        price: sql<
          number | null
        >`coalesce(${fantasySquads.priceAtCapture}, ${fantasyPrices.marketValue})`,
        exact: sql<number>`case when ${fantasySquads.priceAtCapture} is null then 0 else 1 end`,
      })
      .from(fantasySquads)
      .leftJoin(
        fantasyPrices,
        and(
          eq(fantasyPrices.playerId, fantasySquads.playerId),
          eq(fantasyPrices.date, fantasySquads.date),
        ),
      )
      .where(eq(fantasySquads.date, date));

  const raises: (typeof fantasyClauseRaises.$inferInsert)[] = [];

  // Las tres fotos se llevan a la vez porque la del día siguiente es la que
  // confirma o desmiente el refuerzo. Ver la nota de `classifyClauseChange`.
  const byDate = new Map<string, Map<string, Awaited<ReturnType<typeof snapshot>>[number]>>();
  for (const date of dates) {
    byDate.set(date, new Map((await snapshot(date)).map((r) => [r.playerId, r])));
  }

  for (let i = 1; i < dates.length; i += 1) {
    const previous = byDate.get(dates[i - 1])!;
    const current = byDate.get(dates[i])!;
    const following = i + 1 < dates.length ? byDate.get(dates[i + 1])! : null;

    for (const row of current.values()) {
      const before = previous.get(row.playerId);
      if (!before) continue;
      // Un cambio de dueño no es un refuerzo: la cláusula se recalcula sola.
      if (before.teamId !== row.teamId) continue;
      if (before.clause == null || row.clause == null || row.price == null) continue;

      const after = following?.get(row.playerId);
      // Si el jugador cambió de dueño después, esa foto ya no dice nada del
      // suelo que tenía con el dueño anterior.
      const next =
        after && after.teamId === row.teamId && after.clause != null && after.price != null
          ? { clause: after.clause, price: after.price }
          : null;

      const change = classifyClauseChange({
        clauseBefore: before.clause,
        clauseAfter: row.clause,
        priceAfter: row.price,
        next,
        exactPrice: Number(row.exact) === 1,
        tolerance: Number(row.exact) === 1 ? 0 : row.price * LEGACY_PRICE_DRIFT,
      });
      if (change.cost <= 0) continue;

      raises.push({
        date: dates[i],
        playerId: row.playerId,
        teamId: row.teamId,
        clauseBefore: before.clause,
        clauseAfter: row.clause,
        priceAfter: row.price,
        manualRise: change.manual,
        cost: change.cost,
      });
    }
  }

  /**
   * Y los refuerzos que se llevó por delante un clausulazo.
   *
   * Caso real de la liga: la foto de ayer dice que la cláusula de un rival vale
   * 10 M y esa misma tarde otro se lo lleva pagando 15 M. Han pasado **dos**
   * cosas, no una: el dueño reforzó la cláusula hasta 15 M —pagando 2,5 M— y
   * después le robaron al jugador. La comparación entre fotos no puede verlo,
   * porque al día siguiente el jugador ya es de otro y la regla salta el cambio
   * de dueño; el refuerzo se perdía y su dueño se quedaba con 2,5 M que no
   * tenía.
   *
   * El importe del clausulazo **es** una lectura de la cláusula, y de las
   * fiables: es dinero que se movió de verdad. Así que se compara contra la
   * última cláusula conocida bajo ese dueño y contra el precio de ese día, y el
   * exceso se le cobra a quien lo perdió, que es quien lo pagó.
   *
   * Si la foto del mismo día ya había visto la subida, esa vía ya la cobró y
   * aquí no se toca: manda la primera clave `(fecha, jugador)` que llegue.
   */
  const alreadyRaised = new Set(raises.map((r) => `${r.date}:${r.playerId}`));
  const robberies = await db
    .select({
      at: fantasyActivity.at,
      playerId: fantasyActivity.playerId,
      fromTeamId: fantasyActivity.fromTeamId,
      amount: fantasyActivity.amount,
    })
    .from(fantasyActivity)
    .where(eq(fantasyActivity.activityTypeId, ACTIVITY.CLAUSULA));

  const priceRows = await db
    .select({
      playerId: fantasyPrices.playerId,
      date: fantasyPrices.date,
      marketValue: fantasyPrices.marketValue,
    })
    .from(fantasyPrices);
  const priceOn = new Map(priceRows.map((p) => [`${p.date}:${p.playerId}`, p.marketValue]));

  const descending = [...dates].reverse();

  for (const ev of robberies) {
    if (!ev.playerId || !ev.fromTeamId || !ev.amount) continue;

    const date = today(new Date(ev.at * 1000));
    if (alreadyRaised.has(`${date}:${ev.playerId}`)) continue;

    // La última foto en la que el jugador todavía era del que lo perdió: ahí
    // está la cláusula desde la que subió.
    let clauseBefore: number | null = null;
    for (const d of descending) {
      if (d > date) continue;
      const row = byDate.get(d)?.get(ev.playerId);
      if (!row || row.teamId !== ev.fromTeamId) continue;
      if (row.clause == null) continue;
      clauseBefore = row.clause;
      break;
    }
    if (clauseBefore == null) continue;

    const price = priceOn.get(`${date}:${ev.playerId}`) ?? clauseBefore;
    const change = classifyClauseChange({
      clauseBefore,
      clauseAfter: ev.amount,
      priceAfter: price,
      // El importe del clausulazo es dinero movido, no una foto que pueda ir
      // rancia: no hay nada que esperar a confirmar mañana. El margen se queda
      // porque el precio sí viene de otra lectura.
      exactPrice: true,
      tolerance: price * LEGACY_PRICE_DRIFT,
    });
    if (change.cost <= 0) continue;

    raises.push({
      date,
      playerId: ev.playerId,
      teamId: ev.fromTeamId,
      clauseBefore,
      clauseAfter: ev.amount,
      priceAfter: price,
      manualRise: change.manual,
      cost: change.cost,
    });
    alreadyRaised.add(`${date}:${ev.playerId}`);
  }

  await inChunks(raises, (chunk) =>
    db
      .insert(fantasyClauseRaises)
      .values(chunk)
      .onConflictDoUpdate({
        target: [fantasyClauseRaises.date, fantasyClauseRaises.playerId],
        set: {
          clauseAfter: sql`excluded.clause_after`,
          priceAfter: sql`excluded.price_after`,
          manualRise: sql`excluded.manual_rise`,
          cost: sql`excluded.cost`,
        },
      }),
  );

  /**
   * Y se borra lo que ya no se deduce.
   *
   * Sin esto la tabla solo sabe crecer: un refuerzo apuntado con un precio malo
   * seguiría cobrándose para siempre aunque el precio se corrigiera después. Es
   * lo que convierte esta derivación en reparable — se vuelve a pasar y la
   * contabilidad se cura sola.
   */
  const stored = await db
    .select({ date: fantasyClauseRaises.date, playerId: fantasyClauseRaises.playerId })
    .from(fantasyClauseRaises);
  const derived = new Set(raises.map((r) => `${r.date}:${r.playerId}`));
  const obsolete = stored.filter((s) => !derived.has(`${s.date}:${s.playerId}`));

  await inChunks(obsolete, (chunk) =>
    db.delete(fantasyClauseRaises).where(
      or(
        ...chunk.map((s) =>
          and(
            eq(fantasyClauseRaises.date, s.date),
            eq(fantasyClauseRaises.playerId, s.playerId),
          ),
        ),
      ),
    ),
  );

  return record({
    kind: "clauses",
    ok: true,
    rows: raises.length,
    detail:
      `${dates.length} fotos comparadas` +
      (obsolete.length > 0 ? ` · ${obsolete.length} descartados` : ""),
  });
}

/* ── Mercado ─────────────────────────────────────────────────────────────── */

export async function syncMarket(leagueId: string): Promise<SyncOutcome> {
  const result = await fetchMarket(leagueId);
  if (!result.ok) {
    return record({ kind: "market", ok: false, rows: 0, detail: result.reason });
  }

  const date = today();

  const marketRows = result.market.flatMap((entry) => {
    const playerId = entry.playerMaster?.id;
    if (!playerId) return [];
    return [
      {
        date,
        playerId: String(playerId),
        salePrice: entry.salePrice ?? null,
        // El listado de mercado no dice quién vende. Cuando no lo vende el
        // propio juego (`marketPlayerLeague`), el dueño se resuelve cruzando
        // con la foto de plantillas del mismo día, que sí trae `playerMarket`.
        sellerTeamId: null,
        expiresAt: epoch(entry.expirationDate),
        // La demanda del día. Desaparece al cerrar el mercado, así que si no se
        // guarda aquí no queda rastro de por qué subió un precio.
        bids: entry.numberOfBids ?? null,
      },
    ];
  });

  await inChunks(marketRows, (chunk) =>
    db
      .insert(fantasyMarket)
      .values(chunk)
      .onConflictDoUpdate({
        target: [fantasyMarket.date, fantasyMarket.playerId],
        set: {
          salePrice: sql`excluded.sale_price`,
          expiresAt: sql`excluded.expires_at`,
          bids: sql`excluded.bids`,
        },
      }),
  );

  /**
   * Y se borra del día lo que ya no está en el mercado.
   *
   * Sin esto la tabla solo crecía: una subasta que cerró a las 18:30 seguía
   * figurando hasta la medianoche, porque la captura sabe insertar y actualizar
   * pero no retirar. Y un mercado que enseña pujas cerradas no es un mercado.
   */
  const live = new Set(marketRows.map((r) => r.playerId));
  const stored = await db
    .select({ playerId: fantasyMarket.playerId })
    .from(fantasyMarket)
    .where(eq(fantasyMarket.date, date));
  const closed = stored.filter((s) => !live.has(s.playerId)).map((s) => s.playerId);

  await inChunks(closed, (chunk) =>
    db
      .delete(fantasyMarket)
      .where(and(eq(fantasyMarket.date, date), inArray(fantasyMarket.playerId, chunk))),
  );

  return record({
    kind: "market",
    ok: true,
    rows: marketRows.length,
    detail: closed.length > 0 ? `${closed.length} cerrados y retirados` : undefined,
  });
}

/* ── Clasificación ───────────────────────────────────────────────────────── */

export async function syncStandings(leagueId: string): Promise<SyncOutcome> {
  const [standing, week] = await Promise.all([
    fetchStanding(leagueId),
    fetchCurrentWeek(),
  ]);
  if (!standing.ok) {
    return record({ kind: "standings", ok: false, rows: 0, detail: standing.reason });
  }

  const weekNumber = week.ok ? week.week.weekNumber : 0;

  const rows = standing.standing.flatMap((row) =>
    row.team?.id
      ? [
          {
            week: weekNumber,
            teamId: String(row.team.id),
            position: row.position ?? null,
            points: row.points ?? null,
            teamValue: row.team.teamValue ?? null,
          },
        ]
      : [],
  );

  await inChunks(rows, (chunk) =>
    db
      .insert(fantasyStandings)
      .values(chunk)
      .onConflictDoUpdate({
        target: [fantasyStandings.week, fantasyStandings.teamId],
        set: {
          position: sql`excluded.position`,
          points: sql`excluded.points`,
          teamValue: sql`excluded.team_value`,
        },
      }),
  );

  return record({ kind: "standings", ok: true, rows: rows.length });
}

/* ── Puntos por jornada ──────────────────────────────────────────────────── */

/**
 * Puntos de una jornada. Público, así que no depende de la liga.
 *
 * Una jornada en juego se guarda igual: los puntos cambian mientras se juega y
 * la siguiente captura los pisa. Lo que no se puede es dejar de capturarla y
 * esperar a que termine, porque el endpoint sirve la jornada, no el histórico.
 */
export async function syncWeekPoints(week: number): Promise<SyncOutcome> {
  const result = await fetchWeekStats(week);
  if (!result.ok) {
    return record({ kind: "points", ok: false, rows: 0, detail: result.reason });
  }

  const rows = result.points.map((p) => ({
    playerId: p.playerId,
    week,
    points: p.points,
    teamId: p.teamId,
  }));

  await inChunks(rows, (chunk) =>
    db
      .insert(fantasyPoints)
      .values(chunk)
      .onConflictDoUpdate({
        target: [fantasyPoints.playerId, fantasyPoints.week],
        set: { points: sql`excluded.points`, teamId: sql`excluded.team_id` },
      }),
  );

  return record({
    kind: "points",
    ok: true,
    rows: rows.length,
    detail: `jornada ${week}${result.live ? " · en juego" : ""}${rows.length === 0 ? " · sin jugar" : ""}`,
  });
}

/* ── Cuaderno de bitácora de saldos ─────────────────────────────────────── */

/**
 * El valor de cada plantilla en una fecha: la foto de ese día, a precio de ese
 * día.
 *
 * Es la única definición que se puede calcular hacia atrás. El juego publica su
 * propio valor de plantilla en la clasificación, pero esa tabla va por jornada y
 * se sobrescribe en cada pasada, así que del martes no queda nada. Comprobado
 * contra los datos reales: el valor del juego coincide **al euro** con esta
 * suma en los ocho equipos, así que no se pierde nada al calcularlo aquí y se
 * gana poder reconstruir cualquier día.
 *
 * Devuelve también los equipos que ese día no se pueden valorar: si a la foto le
 * falta un precio, o al equipo le falta la foto entera, la suma saldría corta y
 * un patrimonio corto es peor que un hueco.
 */
async function teamValuesOn(
  date: string,
): Promise<{ values: Record<string, number>; unusable: Set<string> }> {
  const rows = await db
    .select({
      teamId: fantasySquads.teamId,
      value: sql<number>`sum(coalesce(${fantasyPrices.marketValue}, 0))`,
      missing: sql<number>`sum(case when ${fantasyPrices.marketValue} is null then 1 else 0 end)`,
    })
    .from(fantasySquads)
    .leftJoin(
      fantasyPrices,
      and(eq(fantasyPrices.playerId, fantasySquads.playerId), eq(fantasyPrices.date, date)),
    )
    .where(eq(fantasySquads.date, date))
    .groupBy(fantasySquads.teamId);

  const values: Record<string, number> = {};
  const unusable = new Set<string>();
  for (const r of rows) {
    values[r.teamId] = Number(r.value ?? 0);
    if (Number(r.missing ?? 0) > 0) unusable.add(r.teamId);
  }
  return { values, unusable };
}

/**
 * Archiva el saldo y el patrimonio de cada participante, día a día.
 *
 * De aquí sale la gráfica de patrimonio de la tarjeta de mánager, y por eso hay
 * una regla dura: **la caja y el valor de plantilla tienen que venir de la misma
 * pasada.** El precio de un jugador se recalcula una vez al día y la plantilla
 * solo se recorre en la pasada completa, mientras que la caja se reconstruye del
 * feed de movimientos y cambia por la tarde. Mezclar las dos cosas es lo que
 * hacía que un día apareciera con 319M —caja de después de vender, plantilla de
 * antes— y el siguiente con 257M, una caída de 62M que nunca ocurrió.
 *
 * De ahí el guardián: si hoy no hay foto de plantilla, no se escribe nada. Es
 * mejor un hueco en la serie que un punto inventado. Por el mismo motivo la
 * pasada ligera ya no llama aquí.
 *
 * Guarda además el saldo **real** del equipo propio, que es el único que la API
 * deja leer y por tanto el único ancla contra el que verificar la desviación.
 */
export async function snapshotBalances(leagueId: string): Promise<SyncOutcome> {
  const ledger = await getFantasyLedger();
  if (ledger.managers.length === 0) {
    return record({ kind: "balances", ok: true, rows: 0, detail: "sin mánagers" });
  }

  const date = today();
  const { values, unusable } = await teamValuesOn(date);
  if (Object.keys(values).length === 0) {
    // El libro mayor sigue dando el patrimonio con la última foto que haya, que
    // para pintar la pantalla de hoy es lo correcto; para archivarlo como el
    // patrimonio *de hoy*, no.
    return record({
      kind: "balances",
      ok: true,
      rows: 0,
      detail: "sin foto de plantilla de hoy: no se archiva",
    });
  }

  // El saldo real solo llega por el listado de ligas, y solo el propio.
  const leagues = await fetchLeagues();
  const realCash =
    leagues.ok
      ? (leagues.leagues.find((l) => String(l.id) === String(leagueId))?.team?.money ?? null)
      : null;

  const rows = ledger.managers
    .filter((m) => values[m.teamId] != null && !unusable.has(m.teamId))
    .map((m) => ({
      date,
      teamId: m.teamId,
      cash: m.cash,
      teamValue: m.teamValue,
      netWorth: m.netWorth,
      spent: totalSpent(m),
      earned: totalEarned(m),
      operations: m.operations,
      realCash: m.teamId === ledger.myTeamId ? realCash : null,
    }));

  await inChunks(rows, (chunk) =>
    db
      .insert(fantasyBalances)
      .values(chunk)
      .onConflictDoUpdate({
        target: [fantasyBalances.date, fantasyBalances.teamId],
        set: {
          cash: sql`excluded.cash`,
          teamValue: sql`excluded.team_value`,
          netWorth: sql`excluded.net_worth`,
          spent: sql`excluded.spent`,
          earned: sql`excluded.earned`,
          operations: sql`excluded.operations`,
          realCash: sql`excluded.real_cash`,
        },
      }),
  );

  // La desviación contra el saldo real es la métrica de salud del módulo: si
  // crece, el libro mayor se está dejando algo por el camino.
  const mine = ledger.managers.find((m) => m.teamId === ledger.myTeamId);
  const drift = mine && realCash != null ? mine.cash - realCash : null;

  return record({
    kind: "balances",
    ok: true,
    rows: rows.length,
    detail: drift == null ? undefined : `desviación propia ${drift}`,
  });
}

/**
 * Recalcula el patrimonio de todos los días pasados desde cero.
 *
 * Se puede porque las dos piezas que hacen falta están archivadas por día: la
 * foto de plantilla y el precio de cada jugador. La caja se saca de reproducir
 * el libro mayor **cortado al amanecer de ese día**, que es el estado con el que
 * la pasada nocturna se encontró la plantilla: los movimientos del juego ocurren
 * de tarde —el más temprano de toda la temporada, a las ocho— así que cortar a
 * medianoche y cortar a las 03:15 dan el mismo número.
 *
 * Es la herramienta de reparación del cuaderno, no un paso del cron: se dispara
 * a mano cuando se corrige una regla y hay que rehacer lo que se escribió con la
 * anterior. Respeta dos cosas: no toca el día de hoy, que es de la pasada viva,
 * y no toca `real_cash`, que solo se puede leer en su momento y no se recupera.
 */
export async function rebuildBalances(): Promise<SyncOutcome> {
  const managers = await db.select().from(fantasyManagers);
  if (managers.length === 0) {
    return record({ kind: "balances", ok: true, rows: 0, detail: "sin mánagers" });
  }

  const [events, raises, dates] = await Promise.all([
    db
      .select({
        eventKey: fantasyActivity.eventKey,
        at: fantasyActivity.at,
        activityTypeId: fantasyActivity.activityTypeId,
        fromTeamId: fantasyActivity.fromTeamId,
        toTeamId: fantasyActivity.toTeamId,
        playerId: fantasyActivity.playerId,
        amount: fantasyActivity.amount,
      })
      .from(fantasyActivity),
    db.select().from(fantasyClauseRaises),
    db.selectDistinct({ date: fantasySquads.date }).from(fantasySquads),
  ]);

  const seeds = managers.map((m) => ({
    teamId: m.teamId,
    managerName: m.managerName,
    initialBudget: m.initialBudget,
  }));
  const clauseCosts = raises.map((r) => ({
    teamId: r.teamId,
    at: Math.floor(new Date(`${r.date}T12:00:00Z`).getTime() / 1000),
    cost: r.cost,
  }));

  const pending = dates
    .map((d) => d.date)
    .filter((d) => d < today())
    .sort();

  const rows: {
    date: string;
    teamId: string;
    cash: number;
    teamValue: number;
    netWorth: number;
    spent: number;
    earned: number;
    operations: number;
  }[] = [];
  let skipped = 0;

  for (const date of pending) {
    const { values, unusable } = await teamValuesOn(date);
    const cut = dayStartSeconds(date);
    const result = replayLedger(
      events.filter((e) => e.at < cut) as LedgerEvent[],
      seeds,
      values,
      clauseCosts.filter((c) => c.at < cut),
    );

    for (const m of result.managers) {
      // Un equipo sin foto ese día no tenía plantilla de cero: es que no se
      // capturó. Se queda fuera y la línea de ese mánager empieza más tarde.
      if (values[m.teamId] == null || unusable.has(m.teamId)) {
        skipped += 1;
        continue;
      }
      rows.push({
        date,
        teamId: m.teamId,
        cash: m.cash,
        teamValue: m.teamValue,
        netWorth: m.netWorth,
        spent: totalSpent(m),
        earned: totalEarned(m),
        operations: m.operations,
      });
    }
  }

  await inChunks(rows, (chunk) =>
    db
      .insert(fantasyBalances)
      .values(chunk)
      .onConflictDoUpdate({
        target: [fantasyBalances.date, fantasyBalances.teamId],
        set: {
          cash: sql`excluded.cash`,
          teamValue: sql`excluded.team_value`,
          netWorth: sql`excluded.net_worth`,
          spent: sql`excluded.spent`,
          earned: sql`excluded.earned`,
          operations: sql`excluded.operations`,
        },
      }),
  );

  return record({
    kind: "balances",
    ok: true,
    rows: rows.length,
    detail: `${pending.length} días recalculados${skipped > 0 ? ` · ${skipped} equipos-día sin foto` : ""}`,
  });
}

/* ── La captura completa ─────────────────────────────────────────────────── */

/**
 * Una pasada entera. El orden importa: los mánagers van primero porque el
 * resto los necesita para resolver a quién pertenece cada cosa.
 *
 * Nunca lanza: cada paso devuelve su resultado y un fallo aislado no impide que
 * los demás se capturen. Perder el mercado de un día es una lástima; perder
 * también los precios por culpa del mercado sería absurdo.
 */
/**
 * La captura ligera: lo que de verdad cambia a lo largo del día.
 *
 * Existe porque **no todo tiene el mismo ritmo**. El precio de un jugador se
 * recalcula una vez al día —comprobado: hay exactamente una fila de precio por
 * jugador y día—, así que pedirlo cada diez minutos reescribiría el mismo
 * número. Lo que sí se mueve entre las nueve de la mañana y las once de la
 * noche son los movimientos de la liga y las pujas del mercado, y esas pujas
 * **desaparecen al cerrar**: si nadie las mira a media tarde, se pierden.
 *
 * Son tres peticiones a LaLiga en vez de las dieciocho de la captura completa,
 * lo que permite llamarla a menudo sin acercarse a su límite de peticiones.
 *
 * Recorre además el catálogo si hoy todavía no hay precios, para que un cron
 * diario fallido se arregle solo en la primera visita del día.
 */
export async function syncFantasyLight(): Promise<SyncOutcome[]> {
  const leagueId = fantasyLeagueId();
  const outcomes: SyncOutcome[] = [];

  const step = async (kind: SyncKind, run: () => Promise<SyncOutcome>) => {
    try {
      outcomes.push(await run());
    } catch (err) {
      outcomes.push({
        kind,
        ok: false,
        rows: 0,
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  /**
   * Autorreparación del precio del día.
   *
   * Dos motivos para volver a pedirlo. El evidente: si el cron nocturno no
   * llegó, hoy no hay precios y la sección entera enseñaría los de ayer sin
   * decirlo. El que costó descubrir: el juego no cierra el día a la misma hora
   * todas las noches, así que la captura de las 03:15 a veces guarda el valor de
   * la víspera. Refrescarlo cada dos horas mientras la app se usa hace que el
   * último valor del día sea el bueno, que es del que salen la subida diaria y
   * la comparación de las cláusulas.
   */
  try {
    const date = today();
    const [existing] = await db
      .select({ n: sql<number>`count(*)` })
      .from(fantasyPrices)
      .where(eq(fantasyPrices.date, date));
    const [last] = await db
      .select({ at: fantasySync.syncedAt })
      .from(fantasySync)
      .where(eq(fantasySync.kind, "prices"));

    const stale = !last || Math.floor(Date.now() / 1000) - last.at > 2 * 3600;
    if (!existing || existing.n === 0 || stale) {
      outcomes.push(...(await syncPlayersAndPrices()));
    }
  } catch {
    // Que falle la comprobación no puede impedir el resto de la captura.
  }

  if (!leagueId) return outcomes;

  await step("activity", () => syncActivity(leagueId));
  await step("market", () => syncMarket(leagueId));
  // Las plantillas también, y esto es lo que cambia la pantalla: son ocho
  // peticiones más, pero son las que hacen que un fichaje de las 18:30 aparezca
  // en la plantilla de quien lo firmó, que un clausulazo mueva al jugador de
  // dueño con su ventana de catorce días recién puesta, y que un vendido
  // desaparezca de todas. Derivar eso del feed sería inventarlo: la ventana de
  // blindaje solo la sabe el juego. Se captura, no se deduce.
  await step("squads", () => syncSquads(leagueId));
  // Y con la foto nueva delante, se recalculan las cláusulas. No cuesta ninguna
  // petición —es puro recálculo sobre lo archivado— y es lo que mantiene los
  // saldos al día sin esperar al cron.
  await step("clauses", () => syncClauseRaises());
  // El saldo del día se archiva aquí cuando la foto es de ahora mismo. La regla
  // dura sigue en pie: caja y valor de plantilla, de la misma pasada.
  await step("balances", () => snapshotBalances(leagueId));

  return outcomes;
}

export async function syncFantasy(): Promise<SyncOutcome[]> {
  const leagueId = fantasyLeagueId();
  const outcomes: SyncOutcome[] = [];

  // El catálogo y los precios son públicos: se capturan aunque no haya liga.
  try {
    outcomes.push(...(await syncPlayersAndPrices()));
  } catch (err) {
    outcomes.push({ kind: "players", ok: false, rows: 0, detail: String(err) });
  }

  // Los puntos de la jornada en curso y de la anterior. La anterior se repite
  // porque una jornada puede cerrarse con revisiones a posteriori, y capturarla
  // una segunda vez cuesta una petición y evita quedarse con datos en vuelo.
  try {
    const week = await fetchCurrentWeek();
    if (week.ok) {
      const current = week.week.weekNumber;
      outcomes.push(await syncWeekPoints(current));
      if (current > 1) outcomes.push(await syncWeekPoints(current - 1));
    }
  } catch (err) {
    outcomes.push({ kind: "points", ok: false, rows: 0, detail: String(err) });
  }

  if (!leagueId) {
    return outcomes;
  }

  const steps: [SyncKind, () => Promise<SyncOutcome>][] = [
    ["managers", () => syncManagers(leagueId)],
    ["activity", () => syncActivity(leagueId)],
    ["squads", () => syncSquads(leagueId)],
    ["market", () => syncMarket(leagueId)],
    // Antes de las cláusulas, y no después: la derivación mide contra el precio
    // del día, y el del catálogo puede ir por detrás del que el juego ya aplica.
    ["prices", () => refreshTrackedPrices()],
    // Depende de las plantillas y de los precios del mismo día: va después.
    ["clauses", () => syncClauseRaises()],
    ["standings", () => syncStandings(leagueId)],
    // El último: reconstruye el libro mayor ya completo de hoy y lo archiva.
    ["balances", () => snapshotBalances(leagueId)],
  ];

  for (const [kind, run] of steps) {
    try {
      outcomes.push(await run());
    } catch (err) {
      outcomes.push({
        kind,
        ok: false,
        rows: 0,
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // Un apunte en el feed del hub solo cuando ha pasado algo de verdad. Sin
  // esto, el panel se llenaría de "capturado" un día sí y otro también.
  const newEvents = outcomes.find((o) => o.kind === "activity")?.rows ?? 0;
  if (newEvents > 0) {
    try {
      await db.insert(activityLog).values({
        module: "/fantasy",
        kind: "captura",
        summary: `${newEvents} movimiento${newEvents === 1 ? "" : "s"} nuevo${newEvents === 1 ? "" : "s"} en la liga`,
        at: Math.floor(Date.now() / 1000),
      });
    } catch {
      // El feed del hub es un adorno: no puede hacer fallar la captura.
    }
  }

  return outcomes;
}

/** Cuándo se capturó cada cosa por última vez. Para poder decir la verdad. */
export async function getSyncState() {
  try {
    return await db.select().from(fantasySync);
  } catch {
    return [];
  }
}

/** Segundos desde la última captura de actividad, o `null` si nunca la hubo. */
export async function secondsSinceLastSync(): Promise<number | null> {
  try {
    const rows = await db
      .select({ syncedAt: sql<number>`max(${fantasySync.syncedAt})` })
      .from(fantasySync);
    const last = rows[0]?.syncedAt;
    return last ? Math.floor(Date.now() / 1000) - last : null;
  } catch {
    return null;
  }
}
