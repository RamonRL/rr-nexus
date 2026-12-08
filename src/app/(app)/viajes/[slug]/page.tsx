import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { TripBoard } from "@/components/viajes/TripBoard";
import { ZurichGuide } from "@/components/viajes/guia/ZurichGuide";
import { ZURICH_SLUG } from "@/content/viajes/zurich";
import { getTrip, getTripChecks } from "@/db/trip-queries";
import { nowTime, today } from "@/lib/today";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getTrip(slug);
  return { title: data ? `${data.trip.name} · Viajes` : "Viaje" };
}

export default async function ViajePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getTrip(slug);
  if (!data) notFound();

  // Un viaje con guía cerrada se pinta con su guía; el resto, con el tablero.
  if (slug === ZURICH_SLUG) {
    const checks = await getTripChecks(data.trip.id);
    return <ZurichGuide tripId={data.trip.id} checks={checks} today={today()} now={nowTime()} />;
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link
          href="/viajes"
          className="inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft className="size-3.5" />
          Viajes
        </Link>

        <h1 className="mt-4 font-display text-4xl sm:text-5xl">{data.trip.name}</h1>
        <p className="mt-2 font-mono text-[0.58rem] uppercase tracking-[0.24em] text-muted-foreground">
          {data.trip.destination ?? "Destino por decidir"}
        </p>
        {data.trip.notes ? (
          <p className="mt-3 max-w-prose font-editorial text-sm text-muted-foreground">
            {data.trip.notes}
          </p>
        ) : null}
      </div>

      {/* El reloj se lee aquí, en el servidor, y baja como dato: dentro del
          render sería impuro y dos renders del mismo estado no coincidirían. */}
      <TripBoard
        tripId={data.trip.id}
        items={data.items}
        startDate={data.trip.startDate}
        endDate={data.trip.endDate}
        today={today()}
        now={nowTime()}
      />
    </div>
  );
}
