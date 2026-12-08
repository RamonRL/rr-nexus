import { type NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth";

/**
 * Puerta única de la app: sin sesión válida, todo redirige a /login guardando la
 * ruta pedida en `?from=` para volver a ella después de entrar.
 *
 * Se llama `proxy` y no `middleware` porque Next 16 renombró la convención (el
 * fichero `middleware.ts` sigue funcionando pero avisa de deprecación).
 *
 * El `(app)/layout.tsx` repite la comprobación a propósito (cinturón y
 * tirantes): si algún día el matcher se toca mal, las páginas siguen protegidas.
 */
export async function proxy(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = await verifySession(token);

  if (!session) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("from", req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  /**
   * Todo menos: la propia pantalla de login, los endpoints públicos con token,
   * las tareas programadas, los estáticos de Next, el manifest de la PWA (el
   * navegador lo pide sin sesión al evaluar la instalabilidad) y cualquier
   * imagen.
   *
   * `api/cron` queda fuera porque Vercel Cron llama por HTTP sin cookie de
   * sesión: redirigirlo al login convertiría la tarea en un 307 silencioso que
   * parece funcionar y no captura nada. Esas rutas se protegen ellas mismas con
   * `CRON_SECRET`, y sin secreto configurado responden 401.
   *
   * `compartir/` es la guía de viaje para los acompañantes: se protege con la
   * clave que lleva el propio enlace (`TRIP_SHARE_TOKEN`) y sin ella da 404.
   */
  matcher: [
    "/((?!login|api/public|api/cron|compartir/|_next/static|_next/image|manifest.webmanifest|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
