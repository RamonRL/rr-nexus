import "server-only";

/**
 * Autenticación contra LaLiga Fantasy.
 *
 * El juego ya no tiene versión web — solo apps de iOS y Android — y su API no
 * expone ningún endpoint de login propio. La identidad vive en un tenant de
 * **Azure AD B2C** de LaLiga que, además del flujo interactivo del móvil, admite
 * el grant **ROPC** (`grant_type=password`): usuario y contraseña directos,
 * server-to-server, sin navegador y sin capturar el tráfico de la app.
 *
 * Dos detalles que importan:
 *
 * - **El bearer que consume la API es el `id_token`, no el `access_token`.** Con
 *   el scope `openid` el tenant a veces solo devuelve `id_token`; por eso se
 *   prefiere ese y se cae al `access_token` únicamente si falta.
 * - **El refresh usa otra política distinta a la del login.** No es un descuido:
 *   la política de ROPC no emite refresh utilizable, y la de sign-in sí.
 *
 * ROPC solo funciona con cuentas locales de email y contraseña. Una cuenta de
 * Google o Apple no puede autenticarse por aquí, y el error lo dice tal cual en
 * vez de fingir un problema de red.
 */

const TOKEN_URL =
  "https://login.laliga.es/laligadspprob2c.onmicrosoft.com/oauth2/v2.0/token";

/** Política del grant de contraseña. */
const ROPC_POLICY = "B2C_1A_ResourceOwnerv2";

/** Política de sign-in, la única que emite un refresh token que sirve. */
const REFRESH_POLICY = "B2C_1A_5ULAIP_PARAMETRIZED_SIGNIN";

/**
 * Cliente nativo de la app móvil. Es público por definición en un flujo OAuth
 * de cliente público: no es un secreto, y va aquí para que el puente funcione
 * sin una variable de entorno más. Se puede sobreescribir si LaLiga lo rota.
 */
const DEFAULT_CLIENT_ID = "af88bcff-1157-40a0-b579-030728aacf0b";

/** Redirect registrado del cliente nativo. ROPC lo exige aunque no redirija. */
const REDIRECT_URI = "authredirect://com.lfp.laligafantasy";

/** El token dura ~24 h; se renueva con cinco minutos de margen. */
const EXPIRY_MARGIN_SEC = 300;

const TIMEOUT_MS = 15_000;

/** Error de autenticación, para poder distinguirlo de un fallo de red. */
export class FantasyAuthError extends Error {
  /** `true` cuando el tenant rechazó las credenciales, no cuando falló la red. */
  readonly credentials: boolean;

  constructor(message: string, credentials = false) {
    super(message);
    this.name = "FantasyAuthError";
    this.credentials = credentials;
  }
}

type CachedToken = {
  bearer: string;
  /** Epoch en segundos. */
  expiresAt: number;
  refreshToken?: string;
};

/**
 * El token vive en `globalThis` y no en un módulo: en desarrollo Next recarga
 * los módulos en cada cambio, y sin esto cada guardado provocaría un login
 * nuevo contra LaLiga.
 */
const globalForToken = globalThis as unknown as {
  __rrFantasyToken?: CachedToken;
};

export function fantasyAuthConfig() {
  const email = process.env.FANTASY_EMAIL;
  const password = process.env.FANTASY_PASSWORD;
  if (!email || !password) return null;
  return {
    email,
    password,
    clientId: process.env.FANTASY_CLIENT_ID || DEFAULT_CLIENT_ID,
  };
}

type TokenResponse = {
  id_token?: string;
  access_token?: string;
  refresh_token?: string;
  expires_on?: number;
  expires_in?: number;
  id_token_expires_in?: number;
  error?: string;
  error_description?: string;
};

function expiryOf(body: TokenResponse): number {
  const nowSec = Math.floor(Date.now() / 1000);
  if (body.expires_on) return body.expires_on;
  const seconds = body.id_token_expires_in ?? body.expires_in ?? 86_400;
  return nowSec + seconds;
}

async function postToken(
  policy: string,
  form: Record<string, string>,
): Promise<TokenResponse> {
  let res: Response;
  try {
    res = await fetch(`${TOKEN_URL}?p=${policy}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(form).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    throw new FantasyAuthError(
      `no se pudo contactar con el proveedor de identidad: ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
  }

  const body = (await res.json().catch(() => ({}))) as TokenResponse;

  if (!res.ok) {
    // AADB2C90225 es literalmente "usuario o contraseña incorrectos". Merece un
    // mensaje distinto: no es un fallo del sistema, es un dato mal puesto.
    const detail = body.error_description || body.error || `HTTP ${res.status}`;
    const badCredentials =
      detail.includes("AADB2C90225") || body.error === "invalid_grant";
    throw new FantasyAuthError(
      badCredentials
        ? "LaLiga rechazó las credenciales"
        : `el proveedor de identidad respondió ${detail.slice(0, 160)}`,
      badCredentials,
    );
  }

  return body;
}

function store(body: TokenResponse, previousRefresh?: string): string {
  // La API acepta el id_token como bearer; el access_token es el plan B.
  const bearer = body.id_token || body.access_token;
  if (!bearer) {
    throw new FantasyAuthError("la respuesta de token no traía ningún token");
  }

  globalForToken.__rrFantasyToken = {
    bearer,
    expiresAt: expiryOf(body),
    // Un refresh no siempre viene en la respuesta de renovación: se conserva el
    // anterior en vez de perderlo y obligar a un login completo.
    refreshToken: body.refresh_token ?? previousRefresh,
  };

  return bearer;
}

async function loginWithPassword(
  cfg: NonNullable<ReturnType<typeof fantasyAuthConfig>>,
): Promise<string> {
  const body = await postToken(ROPC_POLICY, {
    grant_type: "password",
    client_id: cfg.clientId,
    scope: `openid ${cfg.clientId} offline_access`,
    redirect_uri: REDIRECT_URI,
    username: cfg.email,
    password: cfg.password,
    response_type: "id_token",
  });
  return store(body);
}

async function loginWithRefresh(
  cfg: NonNullable<ReturnType<typeof fantasyAuthConfig>>,
  refreshToken: string,
): Promise<string> {
  const body = await postToken(REFRESH_POLICY, {
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: cfg.clientId,
    scope: "openid offline_access",
  });
  return store(body, refreshToken);
}

/**
 * Devuelve un bearer válido, reutilizando el cacheado mientras le quede vida.
 * Lanza `FantasyAuthError`; quien llama es el puente, y él es quien traduce el
 * fallo al contrato `{ok:false, reason}` que la UI sabe pintar.
 */
export async function getFantasyBearer(options?: { force?: boolean }): Promise<string> {
  const cfg = fantasyAuthConfig();
  if (!cfg) throw new FantasyAuthError("faltan FANTASY_EMAIL o FANTASY_PASSWORD");

  const cached = globalForToken.__rrFantasyToken;
  const nowSec = Math.floor(Date.now() / 1000);

  if (!options?.force && cached && cached.expiresAt - EXPIRY_MARGIN_SEC > nowSec) {
    return cached.bearer;
  }

  // Con refresh disponible se intenta primero: es más barato y no expone la
  // contraseña. Si el refresh ha caducado, se cae al login completo.
  if (cached?.refreshToken) {
    try {
      return await loginWithRefresh(cfg, cached.refreshToken);
    } catch {
      delete globalForToken.__rrFantasyToken;
    }
  }

  return loginWithPassword(cfg);
}

/** Olvida el token cacheado. Se llama al recibir un 401 para forzar relogin. */
export function forgetFantasyBearer(): void {
  delete globalForToken.__rrFantasyToken;
}
