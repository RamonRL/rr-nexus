"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { logActivity } from "@/db/queries";
import {
  activityLog,
  exercises,
  routineExercises,
  routines,
  workouts,
  workoutSets,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth-server";
import { formatMinutes, sessionVolume, workingSetCount } from "@/lib/gym";
import { today } from "@/lib/today";

/**
 * Mutaciones del módulo de gimnasio.
 *
 * Hay **una sola acción de escritura**, `syncSessionAction`, y recibe la sesión
 * entera cada vez. Podría enviar solo lo pendiente, pero mandarlo todo la hace
 * auto-reparable: si una sincronización se perdió por un túnel, la siguiente
 * arregla el hueco sin que nadie lleve la cuenta de qué llegó y qué no. Una
 * sesión larga son unos pocos kilobytes; la robustez vale mucho más que eso.
 *
 * Toda la idempotencia descansa en los `clientId` generados en el móvil y en los
 * índices únicos `workouts.client_id` y `(workout_id, client_id)`.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const setSchema = z.object({
  clientId: z.string().min(1).max(64),
  exerciseId: z.number().int().positive().nullable(),
  exercise: z.string().min(1).max(120),
  setIndex: z.number().int().min(1),
  kind: z.enum(["calentamiento", "efectiva", "fallo", "dropset"]),
  reps: z.number().int().min(0).max(1000).nullable(),
  weightKg: z.number().min(0).max(1000).nullable(),
  loadSeconds: z.number().int().min(0).max(36000).nullable(),
  restSec: z.number().int().min(0).max(36000).nullable(),
  note: z.string().max(500).nullable(),
  completedAt: z.number().int().min(0).nullable(),
});

const sessionSchema = z.object({
  clientId: z.string().min(1).max(64),
  date: z.string().regex(ISO_DATE),
  name: z.string().min(1).max(120),
  routineSlug: z.string().max(80).nullable(),
  routineId: z.number().int().positive().nullable(),
  startedAt: z.number().int().min(0),
  finishedAt: z.number().int().min(0).nullable(),
  status: z.enum(["en-curso", "terminada"]),
  notes: z.string().max(2000).nullable(),
  sets: z.array(setSchema).max(300),
});

export type SessionPayload = z.infer<typeof sessionSchema>;

export type SyncResult =
  | { ok: true; workoutId: number; syncedSets: number }
  | { ok: false; error: string };

export async function syncSessionAction(input: unknown): Promise<SyncResult> {
  // Una Server Action es un endpoint HTTP: la sesión se comprueba aquí también,
  // aunque el proxy ya proteja la ruta.
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = sessionSchema.safeParse(input);
  if (!parsed.success) {
    console.error("[gimnasio] payload inválido:", parsed.error.issues.slice(0, 3));
    return { ok: false, error: "Datos de sesión inválidos." };
  }

  const session = parsed.data;
  if (session.date > today()) {
    return { ok: false, error: "No se puede registrar una sesión en el futuro." };
  }

  try {
    // Se lee el estado anterior para saber si este sync es el que la cierra: si
    // no, cada reintento posterior volvería a escribir en el feed de actividad.
    const [existing] = await db
      .select({ id: workouts.id, status: workouts.status })
      .from(workouts)
      .where(eq(workouts.clientId, session.clientId))
      .limit(1);

    const wasFinished = existing?.status === "terminada";

    const durationMin =
      session.finishedAt != null
        ? Math.max(1, Math.round((session.finishedAt - session.startedAt) / 60))
        : null;

    const values = {
      clientId: session.clientId,
      date: session.date,
      name: session.name,
      routineId: session.routineId,
      routineSlug: session.routineSlug,
      status: session.status,
      startedAt: session.startedAt,
      finishedAt: session.finishedAt,
      durationMin,
      notes: session.notes,
    };

    const [workout] = await db
      .insert(workouts)
      .values(values)
      .onConflictDoUpdate({ target: workouts.clientId, set: values })
      .returning({ id: workouts.id });

    // Las series se escriben en lotes: SQLite tiene un techo de variables por
    // sentencia y una sesión larga lo rozaría.
    if (session.sets.length > 0) {
      const rows = session.sets.map((s) => ({ ...s, workoutId: workout.id }));
      for (let i = 0; i < rows.length; i += 50) {
        const batch = rows.slice(i, i + 50);
        await db
          .insert(workoutSets)
          .values(batch)
          .onConflictDoUpdate({
            target: [workoutSets.workoutId, workoutSets.clientId],
            set: {
              exerciseId: sql`excluded.exercise_id`,
              exercise: sql`excluded.exercise`,
              setIndex: sql`excluded.set_index`,
              kind: sql`excluded.kind`,
              reps: sql`excluded.reps`,
              weightKg: sql`excluded.weight_kg`,
              loadSeconds: sql`excluded.load_seconds`,
              restSec: sql`excluded.rest_sec`,
              note: sql`excluded.note`,
              completedAt: sql`excluded.completed_at`,
            },
          });
      }
    }

    // Las series borradas en el móvil deben desaparecer también aquí, o una
    // corrección quedaría a medias.
    const keep = session.sets.map((s) => s.clientId);
    if (keep.length > 0) {
      await db
        .delete(workoutSets)
        .where(
          sql`${workoutSets.workoutId} = ${workout.id} and ${workoutSets.clientId} is not null and ${workoutSets.clientId} not in ${keep}`,
        );
    }

    // Solo se apunta en el feed la primera vez que la sesión se da por cerrada.
    if (session.status === "terminada" && !wasFinished) {
      const volume = sessionVolume(session.sets);
      const sets = workingSetCount(session.sets);
      const duration = session.finishedAt
        ? formatMinutes(session.finishedAt - session.startedAt)
        : null;

      await logActivity({
        module: "/gimnasio",
        kind: "sesion",
        summary: [
          `Sesión de ${session.name.toLowerCase()}`,
          duration,
          `${sets} series`,
          volume > 0 ? `${Math.round(volume).toLocaleString("es-ES")} kg` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        refId: String(workout.id),
      });
    }

    revalidatePath("/gimnasio");
    revalidatePath("/");
    return { ok: true, workoutId: workout.id, syncedSets: session.sets.length };
  } catch (err) {
    console.error("[gimnasio] sync falló:", err);
    return { ok: false, error: "No se ha podido guardar la sesión." };
  }
}

/* ── Rutinas ──────────────────────────────────────────────────────────────── */

const routineSchema = z.object({
  /** Ausente al crear una rutina nueva. */
  id: z.number().int().positive().nullable(),
  name: z.string().min(1).max(80),
  notes: z.string().max(500).nullable(),
  exercises: z
    .array(
      z.object({
        exerciseId: z.number().int().positive(),
        targetSets: z.number().int().min(1).max(20),
        targetRepsMin: z.number().int().min(1).max(100),
        targetRepsMax: z.number().int().min(1).max(100),
      }),
    )
    .max(30),
});

export type RoutineResult = { ok: boolean; error?: string; slug?: string };

/**
 * Guarda una rutina entera: sus datos y su lista de ejercicios en orden.
 *
 * Los ejercicios se borran y se reinsertan en bloque en vez de calcular un diff.
 * Reordenar con un índice único por `(rutina, posición)` obliga a hacer malabares
 * con posiciones temporales para no chocar con el índice a mitad de camino;
 * borrar y reinsertar es una operación, es correcta siempre, y con veinte filas
 * el coste es irrelevante.
 */
export async function saveRoutineAction(input: unknown): Promise<RoutineResult> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = routineSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos de rutina inválidos." };

  const routine = parsed.data;
  const badRange = routine.exercises.find((e) => e.targetRepsMin > e.targetRepsMax);
  if (badRange) {
    return { ok: false, error: "El mínimo de repeticiones no puede superar al máximo." };
  }

  try {
    let routineId = routine.id;
    const slug = slugify(routine.name);

    if (routineId == null) {
      const [created] = await db
        .insert(routines)
        .values({
          slug: await uniqueSlug(slug),
          name: routine.name,
          notes: routine.notes,
          sortOrder: 99,
        })
        .returning({ id: routines.id });
      routineId = created.id;
    } else {
      await db
        .update(routines)
        .set({ name: routine.name, notes: routine.notes })
        .where(eq(routines.id, routineId));
    }

    await db.delete(routineExercises).where(eq(routineExercises.routineId, routineId));

    if (routine.exercises.length > 0) {
      await db.insert(routineExercises).values(
        routine.exercises.map((e, position) => ({
          routineId: routineId as number,
          exerciseId: e.exerciseId,
          position,
          targetSets: e.targetSets,
          targetRepsMin: e.targetRepsMin,
          targetRepsMax: e.targetRepsMax,
        })),
      );
    }

    revalidatePath("/gimnasio");
    revalidatePath("/gimnasio/rutinas");
    revalidatePath("/gimnasio/sesion");
    return { ok: true, slug };
  } catch (err) {
    console.error("[gimnasio] guardar rutina falló:", err);
    return { ok: false, error: "No se ha podido guardar la rutina." };
  }
}

/** Archiva una rutina. No se borra: las sesiones pasadas la siguen citando. */
export async function archiveRoutineAction(input: unknown): Promise<RoutineResult> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = z.object({ id: z.number().int().positive() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };

  try {
    await db
      .update(routines)
      .set({ archivedAt: Math.floor(Date.now() / 1000) })
      .where(eq(routines.id, parsed.data.id));

    revalidatePath("/gimnasio");
    revalidatePath("/gimnasio/rutinas");
    return { ok: true };
  } catch (err) {
    console.error("[gimnasio] archivar rutina falló:", err);
    return { ok: false, error: "No se ha podido archivar la rutina." };
  }
}

function slugify(name: string): string {
  return name
    .normalize("NFD")
    // Se quitan los diacríticos: los slugs van en la URL.
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "rutina";
}

/** Añade un sufijo si el slug ya existe, para no chocar con el índice único. */
async function uniqueSlug(base: string): Promise<string> {
  const existing = await db.select({ slug: routines.slug }).from(routines);
  const taken = new Set(existing.map((r) => r.slug));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 100; i += 1) {
    const candidate = `${base}-${i}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${Date.now()}`;
}

/* ── Notas de ejercicio ───────────────────────────────────────────────────── */

const exerciseNoteSchema = z.object({
  exerciseId: z.number().int().positive(),
  notes: z.string().max(500),
});

/**
 * Guarda las notas de puesta a punto de un ejercicio: altura del banco, agarre,
 * número de la polea.
 *
 * Van en el ejercicio y no en la serie porque son constantes entre sesiones. Es
 * justo lo que no se recuerda al volver dos semanas después, y lo que hace
 * perder cinco minutos recolocando la máquina a ojo.
 */
export async function saveExerciseNotesAction(
  input: unknown,
): Promise<{ ok: boolean; error?: string }> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = exerciseNoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };

  try {
    await db
      .update(exercises)
      .set({ notes: parsed.data.notes.trim() || null })
      .where(eq(exercises.id, parsed.data.exerciseId));

    revalidatePath("/gimnasio");
    revalidatePath("/gimnasio/sesion");
    return { ok: true };
  } catch (err) {
    console.error("[gimnasio] guardar notas falló:", err);
    return { ok: false, error: "No se han podido guardar las notas." };
  }
}

/* ── Borrado de sesiones ──────────────────────────────────────────────────── */

/**
 * Las sesiones se **borran de verdad**, no se marcan como descartadas.
 *
 * La primera versión las archivaba con estado `descartada`, con el argumento de
 * que saber que un día fuiste y lo dejaste a medias también es información. Pero
 * el caso real que hay que resolver es otro: registrar una sesión sin querer, o
 * arrancarla y darse cuenta de que hoy no tocaba. Eso no es información, es
 * ruido, y dejarlo archivado significa que sigue ahí para siempre estorbando
 * cada vez que revisas el historial.
 *
 * Las series caen solas por el `ON DELETE CASCADE` de `workout_sets`. El apunte
 * del feed hay que borrarlo a mano: si no, el panel seguiría anunciando una
 * sesión que ya no existe.
 */
async function deleteWorkoutRows(
  where: ReturnType<typeof eq>,
): Promise<{ deleted: number }> {
  const rows = await db.select({ id: workouts.id }).from(workouts).where(where);
  if (rows.length === 0) return { deleted: 0 };

  const ids = rows.map((r) => String(r.id));
  await db.delete(workouts).where(where);
  await db
    .delete(activityLog)
    .where(
      and(eq(activityLog.module, "/gimnasio"), inArray(activityLog.refId, ids)),
    );

  return { deleted: rows.length };
}

const cancelSchema = z.object({ clientId: z.string().min(1).max(64) });

/**
 * Cancela la sesión en curso. Puede que nunca llegara a subirse (entrenamiento
 * sin cobertura), así que no encontrar nada que borrar **no es un error**: el
 * cliente limpia su copia local de todas formas.
 */
export async function cancelSessionAction(
  input: unknown,
): Promise<{ ok: boolean; error?: string }> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = cancelSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };

  try {
    await deleteWorkoutRows(eq(workouts.clientId, parsed.data.clientId));
    revalidatePath("/gimnasio");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("[gimnasio] cancelar sesión falló:", err);
    return { ok: false, error: "No se ha podido cancelar la sesión." };
  }
}

const deleteSchema = z.object({ id: z.number().int().positive() });

/** Borra una sesión ya terminada, con sus series y su apunte en el feed. */
export async function deleteWorkoutAction(
  input: unknown,
): Promise<{ ok: boolean; error?: string }> {
  if (!(await getCurrentUser())) return { ok: false, error: "Sin sesión." };

  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Datos inválidos." };

  try {
    const { deleted } = await deleteWorkoutRows(eq(workouts.id, parsed.data.id));
    if (deleted === 0) return { ok: false, error: "Esa sesión ya no existe." };

    revalidatePath("/gimnasio");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    console.error("[gimnasio] borrar sesión falló:", err);
    return { ok: false, error: "No se ha podido borrar la sesión." };
  }
}
