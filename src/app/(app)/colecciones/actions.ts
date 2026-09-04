"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { logActivity } from "@/db/queries";
import { activityLog, collectionItems, collectionOwned, collections } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth-server";

/**
 * Marcar y desmarcar cromos.
 *
 * La escritura es una fila que existe o no existe, así que marcar dos veces no
 * duplica nada y desmarcar es un borrado. No hay contador de repes: la decisión
 * fue una casilla.
 */

const toggleSchema = z.object({
  itemId: z.number().int().positive(),
  owned: z.boolean(),
});

export type ToggleResult = { ok: boolean; error?: string };

export async function toggleStickerAction(input: unknown): Promise<ToggleResult> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = toggleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };
  const { itemId, owned } = parsed.data;

  try {
    if (owned) {
      await db.insert(collectionOwned).values({ itemId }).onConflictDoNothing();
    } else {
      await db.delete(collectionOwned).where(eq(collectionOwned.itemId, itemId));
    }

    if (owned) await logIfSectionComplete(itemId);

    revalidatePath("/colecciones", "layout");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("[colecciones] marcar falló:", err);
    return { ok: false, error: "No se ha podido guardar." };
  }
}

/**
 * El feed solo se entera de lo que merece contarse.
 *
 * Quinientos apuntes —uno por cromo— dejarían el panel inservible, así que se
 * apunta **únicamente cuando un equipo o una sección queda completa**, que es lo
 * que de verdad es una noticia. Y solo la primera vez: el `refId` de la sección
 * hace de clave para no repetirlo si se desmarca y se vuelve a marcar.
 */
async function logIfSectionComplete(itemId: number): Promise<void> {
  const [item] = await db
    .select({ collectionId: collectionItems.collectionId, section: collectionItems.section })
    .from(collectionItems)
    .where(eq(collectionItems.id, itemId))
    .limit(1);
  if (!item) return;

  const siblings = await db
    .select({ id: collectionItems.id })
    .from(collectionItems)
    .where(
      and(
        eq(collectionItems.collectionId, item.collectionId),
        eq(collectionItems.section, item.section),
      ),
    );

  const owned = await db
    .select({ itemId: collectionOwned.itemId })
    .from(collectionOwned)
    .where(
      inArray(
        collectionOwned.itemId,
        siblings.map((s) => s.id),
      ),
    );

  if (owned.length !== siblings.length) return;

  // Solo la primera vez: desmarcar y volver a marcar el último cromo no puede
  // anunciar dos veces el mismo equipo.
  const refId = `${item.collectionId}:${item.section}`;
  const [already] = await db
    .select({ id: activityLog.id })
    .from(activityLog)
    .where(and(eq(activityLog.module, "/colecciones"), eq(activityLog.refId, refId)))
    .limit(1);
  if (already) return;

  const [collection] = await db
    .select({ name: collections.name })
    .from(collections)
    .where(eq(collections.id, item.collectionId))
    .limit(1);

  await logActivity({
    module: "/colecciones",
    kind: "seccion-completa",
    summary: `Completaste ${item.section} · ${collection?.name ?? "colección"}`,
    refId,
  });
}
