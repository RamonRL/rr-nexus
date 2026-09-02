"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { logActivity } from "@/db/queries";
import { activityLog, journalEntries } from "@/db/schema";
import { allNavItems } from "@/components/nav-config";
import { getCurrentUser } from "@/lib/auth-server";
import { nowSeconds, today } from "@/lib/today";

/**
 * Mutaciones del Diario.
 *
 * Las tres escrituras dejan su rastro en `activity_log`, que es la primitiva del
 * hub. Y las tres tienen que **mantenerlo**: esa tabla no tiene cascade, así que
 * editar una entrada obliga a corregir su apunte y borrarla, a borrarlo. Un feed
 * que anuncia algo que ya no existe es peor que un feed vacío.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MODULES = allNavItems.map((i) => i.href);

const entrySchema = z.object({
  /** Ausente al crear. */
  id: z.number().int().positive().nullable(),
  date: z.string().regex(ISO_DATE),
  kind: z.enum(["aprendizaje", "error", "decision", "nota"]),
  title: z.string().min(1).max(160),
  body: z.string().max(20_000).nullable(),
  /** Se valida contra la navegación: no puede guardarse un módulo inventado. */
  module: z.string().nullable().refine((v) => v == null || MODULES.includes(v), {
    message: "módulo desconocido",
  }),
  mood: z.number().int().min(1).max(5).nullable(),
  /** Solo tiene sentido en una decisión; el servidor lo ignora en el resto. */
  reviewAt: z.number().int().min(0).nullable(),
});

export type EntryResult = { ok: boolean; error?: string; id?: number };

/** Una línea para el feed. Corta, porque el feed es de una línea. */
function summarize(kind: string, title: string): string {
  const verb =
    kind === "decision"
      ? "Decisión"
      : kind === "error"
        ? "Error anotado"
        : kind === "aprendizaje"
          ? "Aprendizaje"
          : "Nota";
  return `${verb}: ${title}`;
}

export async function saveEntryAction(input: unknown): Promise<EntryResult> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = entrySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };

  const e = parsed.data;
  if (e.date > today()) {
    return { ok: false, error: "No se puede fechar una entrada en el futuro." };
  }

  const values = {
    date: e.date,
    kind: e.kind,
    title: e.title.trim(),
    body: e.body?.trim() || null,
    module: e.module,
    mood: e.mood,
    // Una nota con fecha de revisión sería una decisión disfrazada.
    reviewAt: e.kind === "decision" ? e.reviewAt : null,
    updatedAt: nowSeconds(),
  };

  try {
    if (e.id == null) {
      const [row] = await db
        .insert(journalEntries)
        .values(values)
        .returning({ id: journalEntries.id });

      await logActivity({
        module: "/diario",
        kind: e.kind,
        summary: summarize(e.kind, values.title),
        refId: String(row.id),
      });

      revalidatePath("/diario", "layout");
      revalidatePath("/");
      return { ok: true, id: row.id };
    }

    await db.update(journalEntries).set(values).where(eq(journalEntries.id, e.id));

    // El apunte del feed se corrige, no se duplica. Se excluye el del cierre:
    // comparte `refId` con la entrada y pisarlo borraría la fecha de revisión de
    // la que sale el marcador de decisiones.
    await db
      .update(activityLog)
      .set({ kind: e.kind, summary: summarize(e.kind, values.title) })
      .where(
        and(
          eq(activityLog.module, "/diario"),
          eq(activityLog.refId, String(e.id)),
          ne(activityLog.kind, "cierre"),
        ),
      );

    revalidatePath("/diario", "layout");
    revalidatePath("/");
    return { ok: true, id: e.id };
  } catch (err) {
    console.error("[diario] guardar falló:", err);
    return { ok: false, error: "No se ha podido guardar la entrada." };
  }
}

const idSchema = z.object({ id: z.number().int().positive() });

export async function deleteEntryAction(input: unknown): Promise<EntryResult> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };

  try {
    await db.delete(journalEntries).where(eq(journalEntries.id, parsed.data.id));
    await db
      .delete(activityLog)
      .where(
        and(eq(activityLog.module, "/diario"), eq(activityLog.refId, String(parsed.data.id))),
      );

    revalidatePath("/diario", "layout");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("[diario] borrar falló:", err);
    return { ok: false, error: "No se ha podido borrar la entrada." };
  }
}

const closeSchema = z.object({
  id: z.number().int().positive(),
  verdict: z.enum(["acertada", "fallida", "sin-datos"]),
  outcome: z.string().max(20_000).nullable(),
});

/**
 * Cierra una decisión con su desenlace.
 *
 * El apunte del cierre va con `kind: "cierre"` y es el que fecha la revisión:
 * de ahí sale el «cuánto tardas en revisar» del marcador, sin necesidad de una
 * columna que pueda quedar desincronizada.
 */
export async function closeDecisionAction(input: unknown): Promise<EntryResult> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = closeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };

  const { id, verdict, outcome } = parsed.data;

  try {
    const [entry] = await db
      .select({ title: journalEntries.title, kind: journalEntries.kind })
      .from(journalEntries)
      .where(eq(journalEntries.id, id))
      .limit(1);
    if (!entry) return { ok: false, error: "Esa entrada ya no existe." };
    if (entry.kind !== "decision") {
      return { ok: false, error: "Solo se cierran las decisiones." };
    }

    await db
      .update(journalEntries)
      .set({ verdict, outcome: outcome?.trim() || null, updatedAt: nowSeconds() })
      .where(eq(journalEntries.id, id));

    await logActivity({
      module: "/diario",
      kind: "cierre",
      summary: `Decisión ${verdict}: ${entry.title}`,
      refId: String(id),
    });

    revalidatePath("/diario", "layout");
    revalidatePath("/");
    return { ok: true, id };
  } catch (err) {
    console.error("[diario] cerrar decisión falló:", err);
    return { ok: false, error: "No se ha podido cerrar la decisión." };
  }
}
