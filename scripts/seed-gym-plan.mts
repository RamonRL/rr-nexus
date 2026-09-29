import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import { EXERCISE_CATALOG, ROUTINE_CATALOG } from "../src/db/catalog";

/**
 * Lleva el catálogo de rutinas a una base que ya existe, sin pasar por el seed
 * (que no toca una base con datos).
 *
 * - Ejercicios: solo inserta los que faltan; no pisa las notas de los que hay.
 * - Rutinas del catálogo: las crea o las reescribe enteras, ejercicios incluidos.
 *   Si has editado una a mano, correr esto otra vez la devuelve al catálogo.
 * - Archiva el Empuje/Tracción/Pierna de partida. Archivar no borra: las
 *   sesiones viejas siguen apuntando a ellas.
 *
 *   npx tsx scripts/seed-gym-plan.mts          # base local
 *   npx tsx scripts/seed-gym-plan.mts turso    # producción
 */

const RETIRED = ["empuje", "traccion", "pierna"];

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => [
      l.slice(0, l.indexOf("=")).trim(),
      l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, ""),
    ]),
);

const db =
  process.argv[2] === "turso"
    ? createClient({ url: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN })
    : createClient({ url: env.DATABASE_URL ?? "file:./data/rr-nexus.db" });

await db.batch(
  EXERCISE_CATALOG.map((e) => ({
    sql: `insert into exercises (slug, name, muscle_group, pattern, equipment, is_bodyweight, default_rest_sec)
          values (?, ?, ?, ?, ?, ?, ?) on conflict(slug) do nothing`,
    args: [e.slug, e.name, e.muscleGroup, e.pattern, e.equipment, e.isBodyweight ? 1 : 0, e.restSec],
  })),
);

const ids = new Map(
  (await db.execute("select id, slug from exercises")).rows.map((r) => [
    String(r.slug),
    Number(r.id),
  ]),
);

for (const [i, routine] of ROUTINE_CATALOG.entries()) {
  const [row] = (
    await db.execute({
      sql: `insert into routines (slug, name, notes, sort_order) values (?, ?, ?, ?)
            on conflict(slug) do update set name = excluded.name, notes = excluded.notes,
              sort_order = excluded.sort_order, archived_at = null
            returning id`,
      args: [routine.slug, routine.name, routine.notes, i],
    })
  ).rows;
  const routineId = Number(row.id);

  await db.batch([
    { sql: "delete from routine_exercises where routine_id = ?", args: [routineId] },
    ...routine.exercises.map((re, position) => {
      const exerciseId = ids.get(re.slug);
      if (exerciseId === undefined) throw new Error(`Ejercicio inexistente: ${re.slug}`);
      return {
        sql: `insert into routine_exercises
                (routine_id, exercise_id, position, target_sets, target_reps_min, target_reps_max)
              values (?, ?, ?, ?, ?, ?)`,
        args: [routineId, exerciseId, position, re.sets, re.repsMin, re.repsMax],
      };
    }),
  ]);
}

const retired = await db.execute({
  sql: `update routines set archived_at = unixepoch()
        where slug in (${RETIRED.map(() => "?").join(", ")}) and archived_at is null`,
  args: RETIRED,
});

console.log(
  `Rutinas al día: ${ROUTINE_CATALOG.map((r) => r.name).join(", ")}. Archivadas: ${retired.rowsAffected}.`,
);
