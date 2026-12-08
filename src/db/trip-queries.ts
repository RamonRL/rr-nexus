import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tripChecks, tripItems, trips } from "@/db/schema";
import type { TripItem } from "@/lib/trips";

/** Lecturas de Viajes. Como el resto del repo: nada de aquí lanza. */
async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.warn(`[viajes] ${label} falló, se devuelve el estado vacío:`, err);
    return fallback;
  }
}

export type TripRow = typeof trips.$inferSelect;
export type TripDetail = { trip: TripRow; items: TripItem[] };

export async function getTrips(): Promise<(TripRow & { planned: number; ideas: number })[]> {
  return safe(
    "getTrips",
    async () => {
      const rows = await db.select().from(trips).orderBy(trips.startDate);
      if (rows.length === 0) return [];

      const items = await db
        .select({ tripId: tripItems.tripId, date: tripItems.date })
        .from(tripItems);

      return rows.map((t) => {
        const mine = items.filter((i) => i.tripId === t.id);
        return {
          ...t,
          planned: mine.filter((i) => i.date != null).length,
          ideas: mine.filter((i) => i.date == null).length,
        };
      });
    },
    [],
  );
}

/** Las casillas marcadas de un viaje con guía cerrada. */
export async function getTripChecks(tripId: number): Promise<string[]> {
  return safe(
    "getTripChecks",
    async () => {
      const rows = await db
        .select({ key: tripChecks.key })
        .from(tripChecks)
        .where(eq(tripChecks.tripId, tripId));
      return rows.map((r) => r.key);
    },
    [],
  );
}

export async function getTrip(slug: string): Promise<TripDetail | null> {
  return safe(
    "getTrip",
    async () => {
      const [trip] = await db.select().from(trips).where(eq(trips.slug, slug)).limit(1);
      if (!trip) return null;

      const items = await db
        .select({
          id: tripItems.id,
          kind: tripItems.kind,
          title: tripItems.title,
          area: tripItems.area,
          notes: tripItems.notes,
          link: tripItems.link,
          lat: tripItems.lat,
          lon: tripItems.lon,
          date: tripItems.date,
          startsAt: tripItems.startsAt,
          endsAt: tripItems.endsAt,
          booked: tripItems.booked,
          reference: tripItems.reference,
          price: tripItems.price,
          done: tripItems.done,
          position: tripItems.position,
        })
        .from(tripItems)
        .where(eq(tripItems.tripId, trip.id))
        .orderBy(tripItems.position);

      return { trip, items: items as TripItem[] };
    },
    null,
  );
}
