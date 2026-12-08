"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { logActivity } from "@/db/queries";
import { activityLog, TRIP_KINDS, tripChecks, tripItems, trips } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth-server";
import { parseLatLon } from "@/lib/geo";
import { nowSeconds } from "@/lib/today";

/**
 * Mutaciones de Viajes.
 *
 * Una sola acción de guardado para todo, porque **programar es guardar con
 * fecha**: la idea y el plan son la misma fila, y separar «crear idea» de
 * «meterla en el itinerario» serían dos caminos para escribir lo mismo.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

const itemSchema = z.object({
  id: z.number().int().positive().nullable(),
  tripId: z.number().int().positive(),
  kind: z.enum(TRIP_KINDS),
  title: z.string().min(1).max(160),
  area: z.string().max(120).nullable(),
  notes: z.string().max(4000).nullable(),
  link: z.string().max(500).nullable(),
  /** Lo que ya tuviera guardado: el enlace solo lo pisa si trae posición. */
  lat: z.number().min(-90).max(90).nullable(),
  lon: z.number().min(-180).max(180).nullable(),
  /** Nulo mientras sea una idea; con fecha entra en el itinerario. */
  date: z.string().regex(ISO_DATE).nullable(),
  startsAt: z.string().regex(HH_MM).nullable(),
  endsAt: z.string().regex(HH_MM).nullable(),
  booked: z.boolean(),
  reference: z.string().max(120).nullable(),
  price: z.number().min(0).max(1_000_000).nullable(),
});

export type TripResult = { ok: boolean; error?: string; id?: number };

export async function saveTripItemAction(input: unknown): Promise<TripResult> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };
  const e = parsed.data;

  if (e.endsAt && e.startsAt && e.endsAt < e.startsAt) {
    return { ok: false, error: "La hora de fin va antes que la de inicio." };
  }

  // El enlace es la fuente de la posición cuando la trae dentro. Si no la
  // trae, lo que ya estuviera guardado se queda: un enlace a la web del
  // restaurante no tiene por qué borrar su punto del mapa.
  const fromLink = parseLatLon(e.link);
  const place = fromLink ?? (e.lat != null && e.lon != null ? { lat: e.lat, lon: e.lon } : null);

  const values = {
    kind: e.kind,
    title: e.title.trim(),
    area: e.area?.trim() || null,
    notes: e.notes?.trim() || null,
    link: e.link?.trim() || null,
    lat: place?.lat ?? null,
    lon: place?.lon ?? null,
    date: e.date,
    // Una hora sin día no significa nada: se cae con la fecha.
    startsAt: e.date ? e.startsAt : null,
    endsAt: e.date ? e.endsAt : null,
    booked: e.booked,
    reference: e.reference?.trim() || null,
    price: e.price,
    updatedAt: nowSeconds(),
  };

  try {
    if (e.id == null) {
      const [row] = await db
        .insert(tripItems)
        .values({ ...values, tripId: e.tripId })
        .returning({ id: tripItems.id });
      revalidatePath("/viajes", "layout");
      return { ok: true, id: row.id };
    }

    await db.update(tripItems).set(values).where(eq(tripItems.id, e.id));
    revalidatePath("/viajes", "layout");
    return { ok: true, id: e.id };
  } catch (err) {
    console.error("[viajes] guardar falló:", err);
    return { ok: false, error: "No se ha podido guardar." };
  }
}

const idSchema = z.object({ id: z.number().int().positive() });

export async function deleteTripItemAction(input: unknown): Promise<TripResult> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };

  try {
    await db.delete(tripItems).where(eq(tripItems.id, parsed.data.id));
    await db.delete(activityLog).where(eq(activityLog.refId, `viaje:${parsed.data.id}`));
    revalidatePath("/viajes", "layout");
    return { ok: true };
  } catch (err) {
    console.error("[viajes] borrar falló:", err);
    return { ok: false, error: "No se ha podido borrar." };
  }
}

const doneSchema = z.object({
  id: z.number().int().positive(),
  done: z.boolean(),
});

/**
 * Tachar algo del itinerario.
 *
 * El feed del panel solo se entera de lo que se marca como hecho, y solo la
 * primera vez: un viaje son decenas de cosas y anunciarlas todas —o repetirlas
 * al desmarcar y volver a marcar— dejaría la portada inservible.
 */
export async function toggleTripItemDoneAction(input: unknown): Promise<TripResult> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = doneSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };
  const { id, done } = parsed.data;

  try {
    await db
      .update(tripItems)
      .set({ done, updatedAt: nowSeconds() })
      .where(eq(tripItems.id, id));

    if (done) {
      const [item] = await db
        .select({ title: tripItems.title, tripId: tripItems.tripId })
        .from(tripItems)
        .where(eq(tripItems.id, id))
        .limit(1);

      const refId = `viaje:${id}`;
      const [already] = await db
        .select({ id: activityLog.id })
        .from(activityLog)
        .where(eq(activityLog.refId, refId))
        .limit(1);

      if (item && !already) {
        const [trip] = await db
          .select({ name: trips.name })
          .from(trips)
          .where(eq(trips.id, item.tripId))
          .limit(1);
        await logActivity({
          module: "/viajes",
          kind: "hecho",
          summary: `${trip?.name ?? "Viaje"}: ${item.title}`,
          refId,
        });
      }
    }

    revalidatePath("/viajes", "layout");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("[viajes] marcar falló:", err);
    return { ok: false, error: "No se ha podido guardar." };
  }
}

const checkSchema = z.object({
  tripId: z.number().int().positive(),
  key: z.string().min(1).max(80),
  /** Lo que se lee en el feed: el nombre del sitio, no su clave. */
  label: z.string().min(1).max(160),
  done: z.boolean(),
});

/**
 * Marcar algo de una guía cerrada como hecho.
 *
 * Idempotente por `(viaje, clave)`: marcar dos veces no duplica y desmarcar
 * borra. Igual que en el tablero, el feed solo se entera de la primera vez.
 */
export async function toggleTripCheckAction(input: unknown): Promise<TripResult> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = checkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };
  const { tripId, key, label, done } = parsed.data;

  try {
    if (!done) {
      await db.delete(tripChecks).where(and(eq(tripChecks.tripId, tripId), eq(tripChecks.key, key)));
    } else {
      await db.insert(tripChecks).values({ tripId, key }).onConflictDoNothing();

      const refId = `viaje:${tripId}:${key}`;
      const [already] = await db
        .select({ id: activityLog.id })
        .from(activityLog)
        .where(eq(activityLog.refId, refId))
        .limit(1);

      if (!already) {
        const [trip] = await db.select({ name: trips.name }).from(trips).where(eq(trips.id, tripId)).limit(1);
        await logActivity({ module: "/viajes", kind: "hecho", summary: `${trip?.name ?? "Viaje"}: ${label}`, refId });
      }
    }

    revalidatePath("/viajes", "layout");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("[viajes] marcar casilla falló:", err);
    return { ok: false, error: "No se ha podido guardar." };
  }
}
