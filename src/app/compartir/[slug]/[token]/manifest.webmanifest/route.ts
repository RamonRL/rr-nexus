import { NextResponse } from "next/server";
import { ZURICH_SLUG } from "@/content/viajes/zurich";
import { BRAND_BG } from "@/lib/brand";
import { isShareToken } from "@/lib/share";

/**
 * El manifest de la guía compartida, para que «Añadir a pantalla de inicio» en
 * Android la instale como «Zúrich», con su logo, y abra la guía.
 *
 * El de RR Nexus (`app/manifest.ts`) no sirve aquí: su `start_url` es `/`, y a
 * quien no tiene cuenta eso le abre el login. Lleva la misma clave que la
 * página; sin ella no hay manifest.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; token: string }> }) {
  const { slug, token } = await params;
  if (slug !== ZURICH_SLUG || !isShareToken(token, process.env.TRIP_SHARE_TOKEN)) {
    return new NextResponse(null, { status: 404 });
  }

  const home = `/compartir/${slug}/${token}`;
  return NextResponse.json(
    {
      name: "Zúrich · 17–20 de diciembre",
      short_name: "Zúrich",
      description: "El plan del viaje: itinerario, mapa, dónde comer y mercadillos.",
      lang: "es",
      start_url: home,
      scope: home,
      id: home,
      display: "standalone",
      orientation: "portrait-primary",
      background_color: BRAND_BG,
      theme_color: BRAND_BG,
      icons: [
        { src: "/viajes/zurich/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/viajes/zurich/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      ],
    },
    { headers: { "content-type": "application/manifest+json" } },
  );
}
