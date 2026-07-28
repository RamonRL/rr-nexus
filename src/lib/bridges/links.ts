import "server-only";
import type { ExternalSystem } from "@/components/nav-config";

export type ExternalLinks = Record<ExternalSystem, string | null>;

/**
 * URLs de las apps externas, resueltas en servidor. Se pasan como props a los
 * componentes cliente (la paleta ⌘K, las tiras de puente) porque `process.env`
 * no existe en el navegador.
 *
 * `null` significa "no configurada": la UI omite el botón de abrir en vez de
 * dejar un enlace roto.
 *
 * Ojo con la distinción en rr-finance: `RR_FINANCE_API_URL` es la API de FastAPI
 * en Render (de donde salen los datos) y `RR_FINANCE_URL` es la SPA en Vercel (a
 * donde va el usuario). No son la misma cosa.
 */
export function externalLinks(): ExternalLinks {
  return {
    "rr-finance": clean(process.env.RR_FINANCE_URL),
    "rr-academy": clean(process.env.RR_ACADEMY_URL),
    "rr-coworker": clean(process.env.RR_COWORKER_URL),
  };
}

function clean(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim().replace(/\/+$/, "");
  return trimmed.length > 0 ? trimmed : null;
}
