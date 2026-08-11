import { NextResponse } from "next/server";
import {
  backfillPriceHistory,
  rebuildBalances,
  syncFantasy,
  syncFantasyLight,
} from "@/db/fantasy-ingest";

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
  const url = new URL(request.url);

  // `?backfill=1` siembra el histórico de precios: una petición por jugador,
  // así que es de disparar a mano una vez y nunca desde el cron. La pasada
  // entera pasa del minuto que aguanta una función, de ahí `offset` y `limit`:
  // la respuesta trae `nextOffset` para encadenar el siguiente trozo.
  if (url.searchParams.get("backfill") === "1") {
    const toInt = (name: string) => {
      const raw = url.searchParams.get(name);
      const n = raw == null ? NaN : Number(raw);
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    };

    const outcome = await backfillPriceHistory({
      offset: toInt("offset") ?? 0,
      limit: toInt("limit") ?? 200,
    });

    return NextResponse.json({
      ok: outcome.ok,
      ms: Date.now() - started,
      nextOffset: outcome.nextOffset,
      outcomes: [outcome],
    });
  }

  // `?rebuild=1` rehace el cuaderno de patrimonio de todos los días pasados a
  // partir de las fotos ya archivadas. No habla con LaLiga: es puro recálculo,
  // de disparar a mano cuando se corrige una regla.
  if (url.searchParams.get("rebuild") === "1") {
    const outcome = await rebuildBalances();
    return NextResponse.json({ ok: outcome.ok, ms: Date.now() - started, outcomes: [outcome] });
  }

  // `?light=1` corre solo lo que cambia durante el día: tres peticiones en vez
  // de dieciocho. Es lo que dispara la app al abrirse, y tenerlo también aquí
  // permite probarlo sin navegador.
  const outcomes =
    url.searchParams.get("light") === "1" ? await syncFantasyLight() : await syncFantasy();

  return NextResponse.json({
    ok: outcomes.every((o) => o.ok),
    ms: Date.now() - started,
    outcomes,
  });
}
