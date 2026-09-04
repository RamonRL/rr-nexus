import type { Metadata } from "next";
import Link from "next/link";
import { Plane } from "lucide-react";
import { moduleByHref } from "@/components/nav-config";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { getTrips } from "@/db/trip-queries";
import { dayLabel } from "@/lib/trips";
import { today } from "@/lib/today";
import { EmptyState } from "@/rr-design/components/EmptyState";
import { cn } from "@/rr-design/components/cn";

const MODULE = moduleByHref("/viajes");

export const metadata: Metadata = {
  title: "Viajes",
  description: MODULE.blurb,
};

/** La lista de viajes. Corta a propósito: el sitio donde se trabaja es cada viaje. */
export default async function ViajesPage() {
  const trips = await getTrips();
  const hoy = today();

  return (
    <div className="flex flex-col gap-8">
      <ModuleHeader item={MODULE} />

      {trips.length === 0 ? (
        <EmptyState
          icon={<Plane className="size-5" />}
          title="Ningún viaje todavía"
          description="Un viaje empieza siendo una lista de ideas sueltas y acaba siendo un horario. Aquí aparecerán en cuanto haya uno."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {trips.map((t) => (
            <Link
              key={t.id}
              href={`/viajes/${t.slug}`}
              className={cn(
                "flex flex-col gap-2 rounded-lg border border-border bg-surface p-5 outline-none",
                "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
                "hover:border-accent/50 focus-visible:ring-2 focus-visible:ring-accent",
              )}
            >
              <span className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                {t.destination ?? "Destino por decidir"}
              </span>

              <h2 className="font-display text-2xl leading-tight">{t.name}</h2>

              <p className="font-editorial text-sm text-muted-foreground">
                {t.startDate
                  ? `${dayLabel(t.startDate, hoy)}${t.endDate && t.endDate !== t.startDate ? ` → ${dayLabel(t.endDate, hoy)}` : ""}`
                  : "Sin fechas todavía"}
              </p>

              <p className="tabular font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground">
                {t.planned} en el itinerario · {t.ideas} ideas
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
