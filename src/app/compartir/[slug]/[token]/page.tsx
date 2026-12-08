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
  return {
    title: allowed(slug, token) ? "Zúrich · 17–20 dic" : "No encontrado",
    // Heredado del layout raíz, pero aquí importa el doble: es una URL pública.
    robots: { index: false, follow: false, nocache: true },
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
