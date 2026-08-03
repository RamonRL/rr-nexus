import "server-only";
import {
  forgetFantasyBearer,
  FantasyAuthError,
  fantasyAuthConfig,
  getFantasyBearer,
} from "./fantasy-auth";
import type { BridgeResult } from "./result";

/**
 * Puente con LaLiga Fantasy.
 *
 * Respeta el contrato de `result.ts`: es `server-only`, devuelve
 * `{ok:true,…} | {ok:false, reason}` y **nunca lanza**. Que a LaLiga se le caiga
 * el backend no puede dejar en blanco una pantalla del sistema operativo
 * personal.
 *
 * ## El detalle que costó encontrar
 *
 * Hay **dos backends** con nombres casi idénticos, y elegir el equivocado
 * devuelve datos de la temporada pasada sin avisar de nada:
 *
 * - `api-fantasy.llt-services.com` — congelado en la 25/26.
 * - `fantasy-api.llt-services.com` — el vivo, con las rutas bajo
 *   `/api/v1/competition/{id}/…`.
 *
 * ## Qué necesita token y qué no
 *
 * El catálogo de jugadores, el histórico de precios, la jornada y el calendario
 * son **públicos**. Todo lo que dependa de la liga privada — clasificación,
 * actividad, plantillas, mercado — va con el `id_token` como bearer.
 */

const HOST = "https://fantasy-api.llt-services.com";

/**
 * El juego y las estadísticas son **dos backends distintos detrás del mismo
 * host**: el juego cuelga de `/api` y las estadísticas de `/stats`, con rutas y
 * formas de error propias. Colgar las estadísticas de `/api` devuelve un 404
 * que parece un problema de permisos y no lo es.
 */
const BASE = `${HOST}/api`;

/** 1 es LaLiga. El segmento existe porque la app sirve varias competiciones. */
const COMPETITION_ID = process.env.FANTASY_COMPETITION_ID || "1";

const CMP = `${BASE}/v1/competition/${COMPETITION_ID}`;

const TIMEOUT_MS = 15_000;

/** Los datos públicos cambian una vez al día: no hace falta pedirlos en cada carga. */
const PUBLIC_REVALIDATE_SECONDS = 900;

class FantasyHttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "FantasyHttpError";
    this.status = status;
  }
}

/* ── Transporte ──────────────────────────────────────────────────────────── */

async function publicGet<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "x-lang": "es" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    next: { revalidate: PUBLIC_REVALIDATE_SECONDS },
  });
  if (!res.ok) throw new FantasyHttpError(res.status, `${url} → HTTP ${res.status}`);
  return (await res.json()) as T;
}

/**
 * GET autenticado. Ante un 401 olvida el token y reintenta una vez con uno
 * nuevo: es el mismo patrón que `rr-finance.ts`, y aquí hace falta igual porque
 * el `id_token` de B2C caduca cada 24 h.
 *
 * Nunca se cachea: son datos de la liga privada y cambian con cada movimiento.
 */
async function authedGet<T>(path: string): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const bearer = await getFantasyBearer({ force: attempt > 0 });
    const res = await fetch(path, {
      headers: {
        Accept: "application/json",
        "x-lang": "es",
        Authorization: `Bearer ${bearer}`,
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });

    if (res.status === 401 && attempt === 0) {
      forgetFantasyBearer();
      continue;
    }
    if (!res.ok) {
      throw new FantasyHttpError(res.status, `${path} → HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  }

  throw new FantasyHttpError(401, `${path} sigue devolviendo 401 tras renovar el token`);
}

/**
 * Traduce cualquier excepción al contrato del puente. Es el único sitio donde
 * se decide qué motivo ve el usuario, para que los tres estados de `result.ts`
 * signifiquen siempre lo mismo.
 */
function toFailure(err: unknown): Extract<BridgeResult<never>, { ok: false }> {
  if (err instanceof FantasyAuthError) {
    if (err.message.includes("faltan FANTASY_")) {
      return { ok: false, reason: "not_configured" };
    }
    // Unas credenciales rechazadas son una respuesta del servidor, no una caída.
    return { ok: false, reason: "http_error", detail: err.message };
  }
  if (err instanceof FantasyHttpError) {
    return { ok: false, reason: "http_error", detail: err.message };
  }
  return {
    ok: false,
    reason: "network_error",
    detail: err instanceof Error ? err.message : String(err),
  };
}

/** Si el puente puede siquiera intentarlo. Lo usa `/ajustes`. */
export function isFantasyConfigured(): boolean {
  return fantasyAuthConfig() !== null;
}

/* ── Datos públicos ──────────────────────────────────────────────────────── */

export type FantasyWeek = {
  isLive: boolean;
  weekNumber: number;
  nextWeek?: number;
  previousWeek?: number;
  openingWeekDate: string;
  closingWeekDate?: string;
};

/**
 * El catálogo público. Los ids llegan como cadenas y los números también
 * (`marketValue: "55795361"`), así que se normalizan aquí y no en cada
 * consumidor.
 */
export type FantasyPlayer = {
  playerId: string;
  nickname: string;
  positionId: number;
  teamId: string | null;
  image: string | null;
  playerStatus: string | null;
  marketValue: number;
  points: number;
  averagePoints: number;
  lastSeasonPoints: number | null;
};

type RawPlayer = {
  id: string;
  nickname?: string;
  name?: string;
  positionId?: string | number;
  teamId?: string | number;
  image?: string;
  playerStatus?: string;
  marketValue?: string | number;
  points?: string | number;
  averagePoints?: string | number;
  lastSeasonPoints?: string | number;
};

/** El API mezcla cadenas y números en los mismos campos según el endpoint. */
function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function normalizePlayer(raw: RawPlayer): FantasyPlayer {
  return {
    playerId: String(raw.id),
    nickname: raw.nickname ?? raw.name ?? "—",
    positionId: num(raw.positionId),
    teamId: raw.teamId != null ? String(raw.teamId) : null,
    image: raw.image ?? null,
    playerStatus: raw.playerStatus ?? null,
    marketValue: num(raw.marketValue),
    points: num(raw.points),
    averagePoints: num(raw.averagePoints),
    lastSeasonPoints: raw.lastSeasonPoints != null ? num(raw.lastSeasonPoints) : null,
  };
}

export type WeekResult = BridgeResult<{ week: FantasyWeek }>;

export async function fetchCurrentWeek(): Promise<WeekResult> {
  try {
    const week = await publicGet<FantasyWeek>(`${CMP}/week/current`);
    return { ok: true, week };
  } catch (err) {
    return toFailure(err);
  }
}

export type PlayersResult = BridgeResult<{ players: FantasyPlayer[] }>;

/** Los ~688 jugadores de LaLiga con su precio de hoy. Sin token. */
export async function fetchPlayers(): Promise<PlayersResult> {
  try {
    const raw = await publicGet<RawPlayer[]>(`${CMP}/players`);
    return { ok: true, players: raw.map(normalizePlayer) };
  } catch (err) {
    return toFailure(err);
  }
}

export type FantasyPricePoint = {
  /** `YYYY-MM-DD`. */
  date: string;
  marketValue: number;
  /** Número de pujas ese día: mide el interés real, no solo el precio. */
  bids: number | null;
};

export type PriceHistoryResult = BridgeResult<{ history: FantasyPricePoint[] }>;

/**
 * Serie diaria de precios de un jugador, desde el principio de la temporada.
 * Es el endpoint que hace innecesario reconstruir el histórico a mano: la
 * primera captura ya trae todo lo que ha pasado.
 */
export async function fetchPriceHistory(
  playerId: string,
): Promise<PriceHistoryResult> {
  try {
    const raw = await publicGet<
      { date: string; marketValue: number; bids?: number }[]
    >(`${CMP}/player/${playerId}/market-value`);

    return {
      ok: true,
      history: raw.map((p) => ({
        // Llega como ISO con zona (`2026-06-30T00:00:00+02:00`) y solo importa
        // el día: cortar por la T evita que un `toISOString()` en UTC reste una
        // hora y mueva el precio al día anterior.
        date: p.date.slice(0, 10),
        marketValue: num(p.marketValue),
        bids: p.bids != null ? num(p.bids) : null,
      })),
    };
  } catch (err) {
    return toFailure(err);
  }
}

export type WeekPoints = {
  playerId: string;
  points: number;
  teamId: string | null;
};

export type WeekStatsResult = BridgeResult<{
  points: WeekPoints[];
  /** Si algún partido de la jornada sigue sin terminar. */
  live: boolean;
}>;

type RawMatch = {
  matchState?: number;
  local?: RawSide;
  visitor?: RawSide;
};
type RawSide = {
  id?: string | number;
  players?: { id?: string | number; weekPoints?: number }[];
};

/**
 * Puntos de cada jugador en una jornada.
 *
 * Vive en un backend distinto al resto (`/stats/`, no `/api/`) y es público.
 * Devuelve los partidos de la jornada con la lista de jugadores de cada equipo
 * y sus puntos; durante la pretemporada las listas llegan vacías, que es un
 * estado legítimo y no un fallo.
 *
 * `matchState` 7 es partido terminado. Mientras alguno no lo esté, los puntos
 * pueden cambiar, y por eso se devuelve `live`: una jornada en juego se puede
 * enseñar, pero no se debe dar por definitiva.
 */
export async function fetchWeekStats(week: number): Promise<WeekStatsResult> {
  try {
    const raw = await publicGet<RawMatch[]>(
      `${HOST}/stats/v1/competition/${COMPETITION_ID}/stats/week/${week}`,
    );

    const points: WeekPoints[] = [];
    let live = false;

    for (const match of raw) {
      if (match.matchState != null && match.matchState !== 7) live = true;
      for (const side of [match.local, match.visitor]) {
        const teamId = side?.id != null ? String(side.id) : null;
        for (const p of side?.players ?? []) {
          if (p.id == null) continue;
          points.push({
            playerId: String(p.id),
            points: num(p.weekPoints),
            teamId,
          });
        }
      }
    }

    return { ok: true, points, live };
  } catch (err) {
    return toFailure(err);
  }
}

/* ── Datos de la liga privada (requieren token) ──────────────────────────── */

/**
 * Formas confirmadas con una sonda autenticada contra la liga real.
 *
 * El hallazgo que decide la arquitectura del módulo: **el dinero de los rivales
 * no se puede leer.** `teams/{id}/money` de un equipo ajeno responde 403, y el
 * `teamMoney` de la clasificación llega `null` para todos menos para uno mismo.
 * Por eso la caja de cada participante se reconstruye reproduciendo el libro
 * mayor, y no se pide: no hay a quién pedírsela.
 */

export type FantasyLeague = {
  id: string;
  name: string;
  managersNumber: number;
  access: string;
  /** Mi equipo en esa liga. Es el único sitio donde llega mi dinero. */
  team?: {
    id: number;
    money: number;
    teamValue: number;
    playersNumber: number;
    isAdmin: boolean;
  };
};

export type StandingRow = {
  position: number;
  points: number;
  livePoints: number;
  team: {
    id: string;
    managerId: number;
    teamValue: number;
    teamPoints: number;
    /** Solo viene con valor para el equipo propio; `null` para el resto. */
    teamMoney: number | null;
    isAdmin: boolean;
    manager: { id: string; managerName: string; avatar?: string };
  };
};

/**
 * Un item del feed. Solo `activityTypeId`, `id` y `createdAt` están
 * garantizados: los tipos que mueven dinero traen campos adicionales que aún no
 * se han podido observar porque la liga no ha empezado. Por eso el item entero
 * se archiva en crudo — el índice de firma permite leer lo que venga sin
 * inventarse el tipo.
 */
export type ActivityItem = {
  activityTypeId: number;
  id: string;
  createdAt: string;
  user1Id?: number;
  user2Id?: number;
} & Record<string, unknown>;

export type PlayerMaster = {
  id: string;
  name: string;
  nickname: string;
  positionId: number;
  playerStatus: string;
  marketValue: number;
  points: number;
  averagePoints: number;
  lastSeasonPoints: number;
  team?: { id: string; name: string; badgeColor?: string };
  images?: { transparent?: { "256x256"?: string } };
};

export type SquadPlayer = {
  playerTeamId: string;
  managerId: number;
  /** Lo que costaría llevárselo por cláusula. */
  buyoutClause: number;
  /** ISO con zona. Hasta esa fecha la cláusula está blindada. */
  buyoutClauseLockedEndTime: string | null;
  isShielded: boolean;
  playerMaster: PlayerMaster;
  /** Presente solo si su dueño lo tiene puesto en venta. */
  playerMarket?: {
    id: string;
    salePrice: number;
    expirationDate: string;
    numberOfOffers: number;
    directOffer: boolean;
  } | null;
  manager?: { id: string; managerName: string };
};

export type TeamDetail = {
  id: string;
  managerId: number;
  teamValue: number;
  teamPoints: number;
  teamMoney: number | null;
  playersNumber: number;
  players: SquadPlayer[];
  manager?: { id: string; managerName: string };
};

export type MarketEntry = {
  id: string;
  salePrice: number;
  expirationDate: string;
  status: string;
  numberOfBids: number;
  /** `marketPlayerLeague` = lo vende el propio juego; si no, lo vende un mánager. */
  discr: string;
  playerMaster: PlayerMaster;
};

/**
 * Algunas colecciones llegan como array pelado y otras envueltas en `data`. Se
 * desenvuelve en un solo sitio para que ningún consumidor tenga que adivinar.
 */
function unwrap<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object") {
    const inner = (data as { data?: unknown; elements?: unknown }).data ?? (data as { elements?: unknown }).elements;
    if (Array.isArray(inner)) return inner as T[];
  }
  return [];
}

export type MeResult = BridgeResult<{ me: { id: string; managerName: string } }>;

/** Identidad del usuario autenticado. */
export async function fetchMe(): Promise<MeResult> {
  try {
    const me = await authedGet<{ id: string; managerName: string }>(
      `${BASE}/v4/user/me`,
    );
    return { ok: true, me };
  } catch (err) {
    return toFailure(err);
  }
}

export type LeaguesResult = BridgeResult<{ leagues: FantasyLeague[] }>;

/** Las ligas del usuario. De aquí sale el `leagueId` que usa todo lo demás. */
export async function fetchLeagues(): Promise<LeaguesResult> {
  try {
    return { ok: true, leagues: unwrap<FantasyLeague>(await authedGet(`${CMP}/leagues`)) };
  } catch (err) {
    return toFailure(err);
  }
}

export type StandingResult = BridgeResult<{ standing: StandingRow[] }>;

/** Clasificación: mánagers, puntos y valor de plantilla de cada uno. */
export async function fetchStanding(leagueId: string): Promise<StandingResult> {
  try {
    const data = await authedGet(`${CMP}/leagues/${leagueId}/standing`);
    return { ok: true, standing: unwrap<StandingRow>(data) };
  } catch (err) {
    return toFailure(err);
  }
}

export type ActivityResult = BridgeResult<{ items: ActivityItem[] }>;

/**
 * Una página del feed de actividad. El índice es de página, no de elemento;
 * una página vacía significa que se ha llegado al final del histórico.
 */
export async function fetchActivityPage(
  leagueId: string,
  index = 0,
): Promise<ActivityResult> {
  try {
    const data = await authedGet(`${CMP}/leagues/${leagueId}/activity/${index}`);
    return { ok: true, items: unwrap<ActivityItem>(data) };
  } catch (err) {
    return toFailure(err);
  }
}

export type TeamResult = BridgeResult<{ team: TeamDetail }>;

/**
 * La plantilla de un equipo de la liga. **Funciona para equipos ajenos**, y con
 * ella llega la cláusula de cada jugador rival y su fecha de desbloqueo: es lo
 * que hace posible la pantalla de clausulazos.
 */
export async function fetchTeam(
  leagueId: string,
  teamId: string,
): Promise<TeamResult> {
  try {
    const team = await authedGet<TeamDetail>(
      `${CMP}/leagues/${leagueId}/teams/${teamId}`,
    );
    return { ok: true, team };
  } catch (err) {
    return toFailure(err);
  }
}

export type MarketResult = BridgeResult<{ market: MarketEntry[] }>;

/** El mercado del día en la liga. */
export async function fetchMarket(leagueId: string): Promise<MarketResult> {
  try {
    const data = await authedGet(`${CMP}/league/${leagueId}/market`);
    return { ok: true, market: unwrap<MarketEntry>(data) };
  } catch (err) {
    return toFailure(err);
  }
}

export type MoneyResult = BridgeResult<{ money: number; investment: number }>;

/**
 * Saldo de un equipo. **Solo el propio**: pedir el de un rival devuelve 403, y
 * por eso existe el replay del libro mayor.
 */
export async function fetchTeamMoney(teamId: string): Promise<MoneyResult> {
  try {
    const raw = await authedGet<{ teamMoney?: number; teamInvestment?: number }>(
      `${CMP}/teams/${teamId}/money`,
    );
    return {
      ok: true,
      money: num(raw.teamMoney),
      investment: num(raw.teamInvestment),
    };
  } catch (err) {
    return toFailure(err);
  }
}

/** La liga que se sigue. Sin ella el módulo solo puede pintar datos públicos. */
export function fantasyLeagueId(): string | null {
  return process.env.FANTASY_LEAGUE_ID || null;
}
