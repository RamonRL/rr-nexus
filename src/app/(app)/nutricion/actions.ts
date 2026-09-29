"use server";

import { eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { logActivity } from "@/db/queries";
import { activityLog, foodPreferences, homeLunches } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth-server";
import { FOOD_GROUPS } from "@/lib/foods";
import { today } from "@/lib/today";

const KNOWN = new Set(FOOD_GROUPS.flatMap((g) => g.foods.map((f) => f.slug)));

const schema = z
  .array(
    z.object({
      slug: z.string().refine((s) => KNOWN.has(s)),
      /** `null` devuelve el alimento a "me da igual". */
      verdict: z.enum(["si", "no"]).nullable(),
    }),
  )
  .min(1)
  .max(KNOWN.size);

export type VerdictResult = { ok: boolean; error?: string };

/**
 * Guarda uno o varios veredictos. Es la misma acción para un toque y para
 * "el resto del grupo me gusta": un lote de uno es un lote.
 */
export async function setFoodVerdictsAction(input: unknown): Promise<VerdictResult> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };

  const set = parsed.data.filter((c) => c.verdict !== null);
  const cleared = parsed.data.filter((c) => c.verdict === null).map((c) => c.slug);

  try {
    if (set.length > 0) {
      await db
        .insert(foodPreferences)
        .values(set.map((c) => ({ slug: c.slug, verdict: c.verdict! })))
        .onConflictDoUpdate({
          target: foodPreferences.slug,
          set: { verdict: sql`excluded.verdict`, updatedAt: sql`(unixepoch())` },
        });
    }
    if (cleared.length > 0) {
      await db.delete(foodPreferences).where(inArray(foodPreferences.slug, cleared));
    }

    await logOncePerDay("food-prefs", "Ajustados los alimentos que entran en el plan");
    revalidatePath("/nutricion/despensa");
    return { ok: true };
  } catch (err) {
    console.error("[nutricion] guardar veredictos falló:", err);
    return { ok: false, error: "No se ha podido guardar." };
  }
}

const homeLunchSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  home: z.boolean(),
});

/** Marca o desmarca que ese día se come en casa. Marcar dos veces no duplica. */
export async function setHomeLunchAction(input: unknown): Promise<VerdictResult> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = homeLunchSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };
  const { date, home } = parsed.data;

  try {
    if (home) await db.insert(homeLunches).values({ date }).onConflictDoNothing();
    else await db.delete(homeLunches).where(eq(homeLunches.date, date));

    await logOncePerDay("home-lunch", "Ajustados los días que se come en casa");
    revalidatePath("/nutricion/compra");
    return { ok: true };
  } catch (err) {
    console.error("[nutricion] marcar comida en casa falló:", err);
    return { ok: false, error: "No se ha podido guardar." };
  }
}

/**
 * Un apunte por día y por tipo como mucho: doscientos toques no son doscientas
 * noticias. El `refId` con la fecha hace de clave.
 */
async function logOncePerDay(kind: string, summary: string): Promise<void> {
  const refId = `${kind}-${today()}`;
  const [existing] = await db
    .select({ id: activityLog.id })
    .from(activityLog)
    .where(eq(activityLog.refId, refId))
    .limit(1);
  if (existing) return;
  await logActivity({ module: "/nutricion", kind, summary, refId });
}
