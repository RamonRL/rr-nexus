import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ZurichGuide } from "@/components/viajes/guia/ZurichGuide";
import { ZURICH_SLUG } from "@/content/viajes/zurich";
import { getTrip, getTripChecks } from "@/db/trip-queries";
import { isShareToken } from "@/lib/share";
import { nowTime, today } from "@/lib/today";

/**
 * La guía de un viaje, para los que vienen: sin login y sin el resto del nexus.
 *
 * Vive fuera de `(app)` a propósito —sin shell, sin menú, sin un solo enlace al
 * resto de la app— y el proxy la deja pasar sin sesión. Lo que la protege es la
 * clave del enlace (`TRIP_SHARE_TOKEN`): sin ella, o con otra, la página no
 * existe. Cambiar la variable cierra el enlace para todos.
 *
 * Solo lectura: se ve lo que Ramon marca, pero no se marca. Y aunque alguien
 * llamara a la acción a mano, la acción exige sesión.
 */

const allowed = (slug: string, token: string) =>
  slug === ZURICH_SLUG && isShareToken(token, process.env.TRIP_SHARE_TOKEN);

/** El título solo con la clave buena: con otra, ni siquiera se sabe de qué viaje es. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; token: string }>;
}): Promise<Metadata> {
  const { slug, token } = await params;
  // Heredado del layout raíz, pero aquí importa el doble: es una URL pública.
  const robots = { index: false, follow: false, nocache: true };
  if (!allowed(slug, token)) return { title: "No encontrado", robots };

  // La imagen de la vista previa y los iconos son ficheros de app/compartir/
  // (opengraph-image.jpg, apple-icon.png, icon.png), que Next pone solos y que
  // mandan sobre los de RR Nexus. Aquí va el texto que acompaña a la imagen.
  const description = "El plan del viaje: itinerario, mapa, dónde comer y mercadillos.";
  return {
    // `absolute`: sin el «· RR Nexus» de la plantilla, que a los demás no les dice nada.
    title: { absolute: "Zúrich · 17–20 de diciembre" },
    description,
    robots,
    openGraph: {
      title: "Zúrich · 17–20 de diciembre",
      description,
      type: "website",
      locale: "es_ES",
      // Explícita: un `openGraph` en la página sustituye entero al de la carpeta
      // de arriba, imagen incluida, aunque la imagen sea un fichero de ahí.
      images: [{ url: "/compartir/opengraph-image.jpg", width: 600, height: 600, alt: "Zúrich, 17–20 de diciembre" }],
    },
    manifest: `/compartir/${slug}/${token}/manifest.webmanifest`,
    // El nombre bajo el icono en el iPhone; el icono es apple-icon.png.
    appleWebApp: { capable: true, title: "Zúrich", statusBarStyle: "black-translucent" },
  };
}

export default async function SharedTripPage({
  params,
}: {
  params: Promise<{ slug: string; token: string }>;
}) {
  const { slug, token } = await params;
  if (!allowed(slug, token)) notFound();

  const data = await getTrip(slug);
  if (!data) notFound();
  const checks = await getTripChecks(data.trip.id);

  return (
    // La muesca va en un envoltorio aparte: pt-safe pisaría el padding de arriba de py-8.
    <div className="pt-safe">
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 pb-16 sm:px-6 lg:px-8">
        <ZurichGuide tripId={data.trip.id} checks={checks} today={today()} now={nowTime()} shared />
      </main>
    </div>
  );
}
