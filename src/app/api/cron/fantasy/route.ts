import { NextResponse } from "next/server";
import { syncFantasy } from "@/db/fantasy-ingest";

/**
 * La captura diaria de LaLiga Fantasy.
 *
 * Es el único endpoint público del proyecto, y existe porque Vercel Cron llama
 * por HTTP: no hay forma de agendar trabajo en serverless sin una ruta que
 * alguien pueda invocar. Por eso va detrás de un secreto compartido.
 *
 * Vercel manda `Authorization: Bearer $CRON_SECRET` en sus llamadas
 * programadas; se acepta también `?secret=` para poder dispararla a mano desde
 * el móvil el día que haga falta.
 */

/** La captura habla con LaLiga y escribe: no se cachea jamás. */
export const dynamic = "force-dynamic";

/** Recorrer todas las plantillas lleva su tiempo; el default de 10 s se queda corto. */
export const maxDuration = 60;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  // Sin secreto configurado el endpoint queda cerrado, no abierto. Un fallo de
  // configuración no puede convertirse en una puerta sin llave.
  if (!secret) return false;

  const header = request.headers.get("authorization");
  if (header === `Bearer ${secret}`) return true;

  const url = new URL(request.url);
  return url.searchParams.get("secret") === secret;
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const started = Date.now();
  const outcomes = await syncFantasy();

  return NextResponse.json({
    ok: outcomes.every((o) => o.ok),
    ms: Date.now() - started,
    outcomes,
  });
}
