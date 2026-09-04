import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { collectionItems, collectionOwned, collections } from "@/db/schema";
import type { Item } from "@/lib/collections";

/**
 * Lecturas de Colecciones.
 *
 * Misma ley que el resto: **nada de aquí lanza**. Una colección sin sembrar es un
 * estado legítimo, no un fallo.
 */
async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.warn(`[colecciones] ${label} falló, se devuelve el estado vacío:`, err);
    return fallback;
  }
}

export type CollectionRow = typeof collections.$inferSelect;

export type CollectionDetail = {
  collection: CollectionRow;
  items: Item[];
  /** Los ids de los cromos ya pegados. */
  owned: number[];
};

/** Las colecciones con su recuento, para la estantería. */
export async function getCollections(): Promise<
  (CollectionRow & { total: number; have: number })[]
> {
  return safe(
    "getCollections",
    async () => {
      const rows = await db.select().from(collections).orderBy(collections.id);
      if (rows.length === 0) return [];

      const items = await db
        .select({ id: collectionItems.id, collectionId: collectionItems.collectionId })
        .from(collectionItems);
      const owned = new Set(
        (await db.select({ itemId: collectionOwned.itemId }).from(collectionOwned)).map(
          (o) => o.itemId,
        ),
      );

      return rows.map((c) => {
        const mine = items.filter((i) => i.collectionId === c.id);
        return {
          ...c,
          total: mine.length,
          have: mine.filter((i) => owned.has(i.id)).length,
        };
      });
    },
    [],
  );
}

/**
 * Una colección entera: catálogo y progreso.
 *
 * Los cromos van al cliente de una vez —quinientos y pico, cada uno cuatro
 * campos cortos— porque filtrar y buscar en el navegador es instantáneo y un
 * viaje al servidor por tecla no lo sería. Es el mismo trato que el catálogo de
 * jugadores de Fantasy.
 */
export async function getCollection(slug: string): Promise<CollectionDetail | null> {
  return safe(
    "getCollection",
    async () => {
      const [collection] = await db
        .select()
        .from(collections)
        .where(eq(collections.slug, slug))
        .limit(1);
      if (!collection) return null;

      const items = await db
        .select({
          id: collectionItems.id,
          code: collectionItems.code,
          section: collectionItems.section,
          sectionKind: collectionItems.sectionKind,
          name: collectionItems.name,
          role: collectionItems.role,
          edition: collectionItems.edition,
          position: collectionItems.position,
        })
        .from(collectionItems)
        .where(eq(collectionItems.collectionId, collection.id))
        .orderBy(collectionItems.position);

      const owned = await db
        .select({ itemId: collectionOwned.itemId })
        .from(collectionOwned)
        .innerJoin(collectionItems, eq(collectionItems.id, collectionOwned.itemId))
        .where(eq(collectionItems.collectionId, collection.id));

      return { collection, items, owned: owned.map((o) => o.itemId) };
    },
    null,
  );
}
