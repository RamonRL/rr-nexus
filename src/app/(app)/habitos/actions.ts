"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { logActivity } from "@/db/queries";
import { habitEntries, habits } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth-server";
import { today } from "@/lib/today";

const toggleSchema = z.object({
  habitId: z.number().int().positive(),
  /** `YYYY-MM-DD`. Se valida el formato porque llega desde el cliente. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  done: z.boolean(),
});

export type ToggleResult = { ok: boolean; error?: string };

/**
 * Marca o desmarca un hábito en un día.
 *
 * Es **idempotente**: escribe con `ON CONFLICT DO UPDATE` sobre la clave única
 * (habit_id, date), así que pulsar dos veces o que se dupliquen dos peticiones no
 * crea filas de más. Es la regla de `06-ux-patterns.md` para escrituras con clave
 * natural.
 *
 * No se permite marcar en el futuro: además de no tener sentido, inflaría las
 * rachas.
 */
export async function toggleHabitAction(input: {
  habitId: number;
  date: string;
  done: boolean;
}): Promise<ToggleResult> {
  // Aunque el proxy ya protege la ruta, una Server Action es un endpoint HTTP:
  // se comprueba la sesión aquí también.
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = toggleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };

  const { habitId, date, done } = parsed.data;
  if (date > today()) return { ok: false, error: "No se puede marcar en el futuro." };

  try {
    await db
      .insert(habitEntries)
      .values({ habitId, date, done })
      .onConflictDoUpdate({
        target: [habitEntries.habitId, habitEntries.date],
        set: { done, updatedAt: sql`(unixepoch())` },
      });

    // El feed solo recoge lo que se cumple: un desmarcado suele ser una
    // corrección, y llenar el registro de correcciones no aporta nada.
    if (done) {
      const [habit] = await db
        .select({ name: habits.name })
        .from(habits)
        .where(eq(habits.id, habitId))
        .limit(1);

      if (habit) {
        await logActivity({
          module: "/habitos",
          kind: "marcado",
          summary: `${habit.name}, cumplido`,
          refId: `${habitId}:${date}`,
        });
      }
    }

    revalidatePath("/habitos");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("[habitos] toggle falló:", err);
    return { ok: false, error: "No se ha podido guardar." };
  }
}

/** Borra la marca de un día por completo (distinto de marcarla como no hecha). */
export async function clearHabitEntryAction(input: {
  habitId: number;
  date: string;
}): Promise<ToggleResult> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = toggleSchema.omit({ done: true }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };

  try {
    await db
      .delete(habitEntries)
      .where(
        and(
          eq(habitEntries.habitId, parsed.data.habitId),
          eq(habitEntries.date, parsed.data.date),
        ),
      );
    revalidatePath("/habitos");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("[habitos] borrado falló:", err);
    return { ok: false, error: "No se ha podido borrar." };
  }
}
