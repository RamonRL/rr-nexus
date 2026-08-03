/**
 * migrate-to-turso.mjs — copia la base local a una base remota de Turso.
 *
 *   node scripts/migrate-to-turso.mjs                # simulacro, no escribe
 *   node scripts/migrate-to-turso.mjs --write        # copia de verdad
 *
 * Lee el origen de `DATABASE_URL_LOCAL` (por defecto el fichero de ./data/) y el
 * destino de `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`, que se ponen en
 * `.env.local` antes de lanzarlo.
 *
 * El esquema **no** se crea aquí: eso lo hace `pnpm db:push` apuntando a Turso,
 * que es lo que ya sabe construirlo desde `src/db/schema.ts`. Este script solo
 * mueve filas.
 *
 * El orden de las tablas respeta las claves ajenas: los padres antes que los
 * hijos. Y se vacía el destino tabla por tabla antes de copiar, para que
 * relanzarlo sea idempotente en vez de duplicar.
 */
import { createClient } from "@libsql/client";

process.loadEnvFile(".env.local");

const WRITE = process.argv.includes("--write");

/** Padres antes que hijos: workout_sets referencia workouts y exercises. */
const TABLES = [
  "exercises",
  "routines",
  "routine_exercises",
  "habits",
  "habit_entries",
  "body_metrics",
  "workouts",
  "workout_sets",
  "journal_entries",
  "goals",
  "app_store",
  "activity_log",
];

const sourceUrl = process.env.DATABASE_URL_LOCAL ?? "file:./data/rr-nexus.db";
const targetUrl = process.env.TURSO_DATABASE_URL;
const targetToken = process.env.TURSO_AUTH_TOKEN;

if (!targetUrl) {
  console.error(
    "Falta TURSO_DATABASE_URL en .env.local (y TURSO_AUTH_TOKEN si la base lo pide).",
  );
  process.exit(1);
}

const source = createClient({ url: sourceUrl });
const target = createClient(
  targetToken ? { url: targetUrl, authToken: targetToken } : { url: targetUrl },
);

/** Escapa un valor para SQL. Se usan parámetros, así que esto es solo para el log. */
function preview(row) {
  const first = Object.values(row).slice(0, 3).map((v) => String(v ?? "null").slice(0, 18));
  return first.join(" · ");
}

async function main() {
  console.log(`origen:  ${sourceUrl}`);
  console.log(`destino: ${targetUrl}`);
  console.log(WRITE ? "\nMODO ESCRITURA\n" : "\nSIMULACRO (usa --write para copiar)\n");

  let totalRows = 0;

  for (const table of TABLES) {
    let rows;
    try {
      const result = await source.execute(`select * from ${table}`);
      rows = result.rows;
    } catch {
      console.log(`  ${table.padEnd(20)} no existe en el origen, se salta`);
      continue;
    }

    if (rows.length === 0) {
      console.log(`  ${table.padEnd(20)} 0 filas`);
      continue;
    }

    totalRows += rows.length;
    const columns = Object.keys(rows[0]);

    if (!WRITE) {
      console.log(`  ${table.padEnd(20)} ${String(rows.length).padStart(5)} filas   ${preview(rows[0])}`);
      continue;
    }

    // Se vacía primero para que relanzar no duplique. En orden inverso al de
    // inserción no hace falta: se borra tabla a tabla justo antes de llenarla, y
    // las hijas se procesan después que sus padres.
    await target.execute(`delete from ${table}`);

    const placeholders = `(${columns.map(() => "?").join(", ")})`;
    const sql = `insert into ${table} (${columns.join(", ")}) values ${placeholders}`;

    // Por lotes: una sentencia por fila dentro de un batch, que libSQL agrupa en
    // una sola ida y vuelta.
    const BATCH = 100;
    for (let i = 0; i < rows.length; i += BATCH) {
      const chunk = rows.slice(i, i + BATCH);
      await target.batch(
        chunk.map((row) => ({ sql, args: columns.map((c) => row[c] ?? null) })),
        "write",
      );
    }

    console.log(`  ${table.padEnd(20)} ${String(rows.length).padStart(5)} filas copiadas`);
  }

  console.log(`\ntotal: ${totalRows} filas`);

  if (WRITE) {
    console.log("\ncomprobación en destino:");
    for (const table of TABLES) {
      try {
        const [{ n }] = (await target.execute(`select count(*) as n from ${table}`)).rows;
        console.log(`  ${table.padEnd(20)} ${String(n).padStart(5)}`);
      } catch {
        console.log(`  ${table.padEnd(20)} no existe en destino`);
      }
    }
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => {
    source.close();
    target.close();
  });
