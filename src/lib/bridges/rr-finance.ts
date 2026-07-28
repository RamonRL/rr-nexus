import "server-only";
import {
  BRIDGE_REVALIDATE_SECONDS,
  type BridgeResult,
  COLD_START_TIMEOUT_MS,
} from "./result";

/**
 * Puente con rr-finance, **sin tocar rr-finance**.
 *
 * A diferencia de rr-academy, su API de FastAPI no tiene un endpoint público con
 * token: todo va detrás de un JWT que se obtiene en `POST /login`. Así que aquí
 * se hace ese login desde el servidor con las mismas credenciales de
 * `APP_USERNAME`/`APP_PASSWORD` que usa la SPA, y se reutiliza el token.
 *
 * Dos detalles que importan:
 *
 * - **Se llama desde el servidor**, nunca desde el navegador. Por eso da igual que
 *   la lista de CORS de rr-finance no incluya el dominio de nexus, y por eso las
 *   credenciales no salen de la máquina.
 * - **Ese JWT no lleva `exp`** (se firma sin caducidad). Se cachea en `globalThis`
 *   y solo se renueva si una llamada responde 401. Si algún día se le añade
 *   caducidad, este código seguirá funcionando: el 401 fuerza el relogin.
 */

type Account = {
  id: number;
  name: string;
  icon: string;
  color: string;
  balance: number;
};

type MonthSummary = {
  income: number;
  expenses: number;
  balance: number;
};

type InvestmentsSummary = {
  total_invested: number;
  current_value: number;
  total_pnl: number;
  return_pct: number;
  count: number;
};

export type FinanceSnapshot = {
  /** Suma de los saldos de todas las cuentas. */
  liquid: number;
  /** Valor actual de la cartera. */
  invested: number;
  /** Líquido + cartera. */
  netWorth: number;
  /** Ingresos menos gastos del mes en curso. */
  monthBalance: number;
  monthIncome: number;
  monthExpenses: number;
  /** Rentabilidad de la cartera en porcentaje. */
  returnPct: number;
  accounts: { name: string; balance: number }[];
};

export type FinanceResult = BridgeResult<{ snapshot: FinanceSnapshot }>;

const globalForToken = globalThis as unknown as { __rrFinanceToken?: string };

function config() {
  const baseUrl = process.env.RR_FINANCE_API_URL;
  const username = process.env.RR_FINANCE_USER;
  const password = process.env.RR_FINANCE_PASSWORD;
  if (!baseUrl || !username || !password) return null;
  return { root: baseUrl.replace(/\/+$/, ""), username, password };
}

async function login(cfg: NonNullable<ReturnType<typeof config>>): Promise<string> {
  const res = await fetch(`${cfg.root}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: cfg.username, password: cfg.password }),
    signal: AbortSignal.timeout(COLD_START_TIMEOUT_MS),
    // El login nunca se cachea: es una escritura desde el punto de vista de Next.
    cache: "no-store",
  });

  if (!res.ok) throw new HttpError(`login HTTP ${res.status}`);

  const data = (await res.json()) as { token?: string };
  if (!data.token) throw new HttpError("login sin token en la respuesta");

  globalForToken.__rrFinanceToken = data.token;
  return data.token;
}

class HttpError extends Error {}

/** GET autenticado que reintenta una vez con token nuevo si recibe un 401. */
async function authedGet<T>(
  cfg: NonNullable<ReturnType<typeof config>>,
  path: string,
): Promise<T> {
  let token = globalForToken.__rrFinanceToken ?? (await login(cfg));

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const res = await fetch(`${cfg.root}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(COLD_START_TIMEOUT_MS),
      next: { revalidate: BRIDGE_REVALIDATE_SECONDS },
    });

    if (res.status === 401 && attempt === 0) {
      // Token caducado o AUTH rotado al otro lado: uno nuevo y se reintenta.
      delete globalForToken.__rrFinanceToken;
      token = await login(cfg);
      continue;
    }

    if (!res.ok) throw new HttpError(`${path} HTTP ${res.status}`);
    return (await res.json()) as T;
  }

  throw new HttpError(`${path} sigue devolviendo 401 tras renovar el token`);
}

export async function fetchFinanceSnapshot(): Promise<FinanceResult> {
  const cfg = config();
  if (!cfg) return { ok: false, reason: "not_configured" };

  // El mes en curso según Madrid: pedirle a la API el mes en UTC daría el mes
  // anterior durante las primeras horas del día 1.
  const madrid = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "numeric",
  }).formatToParts(new Date());
  const year = madrid.find((p) => p.type === "year")?.value ?? "";
  const month = madrid.find((p) => p.type === "month")?.value ?? "";

  try {
    const [accounts, month_, investments] = await Promise.all([
      authedGet<Account[]>(cfg, "/balances"),
      authedGet<MonthSummary>(cfg, `/summary?year=${year}&month=${month}`),
      authedGet<InvestmentsSummary>(cfg, "/investments/summary"),
    ]);

    // El patrimonio líquido se calcula sumando los saldos por cuenta, no con el
    // `account_balance` de /summary: ese campo solo es correcto cuando se pide
    // para una cuenta concreta (sin account_id ignora los saldos iniciales).
    const liquid = accounts.reduce((sum, a) => sum + a.balance, 0);
    const invested = investments.current_value;

    return {
      ok: true,
      snapshot: {
        liquid,
        invested,
        netWorth: liquid + invested,
        monthBalance: month_.balance,
        monthIncome: month_.income,
        monthExpenses: month_.expenses,
        returnPct: investments.return_pct,
        accounts: accounts.map((a) => ({ name: a.name, balance: a.balance })),
      },
    };
  } catch (err) {
    if (err instanceof HttpError) {
      return { ok: false, reason: "http_error", detail: err.message };
    }
    return {
      ok: false,
      reason: "network_error",
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Formato de euros para las cifras del panel. Compacto para que quepan. */
export function euros(value: number, compact = false): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    notation: compact && Math.abs(value) >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: compact && Math.abs(value) >= 10_000 ? 1 : 0,
  }).format(value);
}
