import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";

/**
 * Siembra el catálogo de una colección desde su JSON.
 *
 * Es idempotente por `(colección, sección, código)` y **no toca
 * `collection_owned`**: correrlo otra vez cuando salga la tercera edición añade
 * los cromos nuevos y deja intacto lo que ya está pegado. Esa es toda la razón
 * de que el catálogo y el progreso vivan en tablas distintas.
 *
 *   node scripts/seed-collections.mjs [ruta.json]        # base local
 *   node scripts/seed-collections.mjs [ruta.json] turso  # producción
 */

const [, , fileArg, target] = process.argv;
const file = fileArg ?? "src/db/data/liga-este-2026-27.json";
const data = JSON.parse(readFileSync(file, "utf8"));

function env() {
  const raw = readFileSync(".env.local", "utf8");
  return Object.fromEntries(
    raw
      .split(/\r?\n/)
      .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
      .map((l) => [
        l.slice(0, l.indexOf("=")).trim(),
        l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, ""),
      ]),
  );
}

const e = env();
const db =
  target === "turso"
    ? createClient({ url: e.TURSO_DATABASE_URL, authToken: e.TURSO_AUTH_TOKEN })
    : createClient({ url: e.DATABASE_URL ?? "file:./data/rr-nexus.db" });

await db.execute({
  sql: `insert into collections (slug, name, publisher, season, banner)
        values (?, ?, ?, ?, ?)
        on conflict(slug) do update set name = excluded.name,
          publisher = excluded.publisher, season = excluded.season,
          banner = excluded.banner`,
  args: [
    data.slug,
    data.name,
    data.publisher ?? null,
    data.season ?? null,
    data.banner ?? null,
  ],
});

const [{ id: collectionId }] = (
  await db.execute({ sql: "select id from collections where slug = ?", args: [data.slug] })
).rows;

// En lotes, que cada sentencia contra Turso es un viaje de red.
const CHUNK = 100;
for (let i = 0; i < data.items.length; i += CHUNK) {
  const batch = data.items.slice(i, i + CHUNK);
  await db.batch(
    batch.map((item) => ({
      sql: `insert into collection_items
              (collection_id, code, edition, section, section_kind, name, role, position)
            values (?, ?, ?, ?, ?, ?, ?, ?)
            on conflict(collection_id, section, code) do update set
              edition = excluded.edition, section_kind = excluded.section_kind,
              name = excluded.name, role = excluded.role, position = excluded.position`,
      args: [
        collectionId,
        item.code,
        item.edition,
        item.section,
        item.sectionKind,
        item.name,
        item.role,
        item.position,
      ],
    })),
    "write",
  );
}

const total = (
  await db.execute({
    sql: "select count(*) n from collection_items where collection_id = ?",
    args: [collectionId],
  })
).rows[0].n;
const owned = (
  await db.execute(
    `select count(*) n from collection_owned o
     join collection_items i on i.id = o.item_id where i.collection_id = ${collectionId}`,
  )
).rows[0].n;

console.log(
  `${data.name} en ${target === "turso" ? "Turso" : "local"}: ${total} cromos · ${owned} pegados`,
);
