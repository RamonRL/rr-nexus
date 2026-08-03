import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  exercises,
  routineExercises,
  routines,
  workouts,
  workoutSets,
} from "@/db/schema";
import {
  detectRecords,
  type ExerciseRecords,
  type GymSet,
  type HistorySet,
  NO_RECORDS,
  nextTargetWeight,
  sessionsPerWeek,
  sessionVolume,
  type SetKind,
  topSet,
  volumeByMuscle,
  weekStreak,
  workingSetCount,
} from "@/lib/gym";
import { addDays, type IsoDate, weekStart } from "@/lib/metrics";
import { today } from "@/lib/today";

/**
 * Lecturas del módulo de gimnasio.
 *
 * Vive aparte de `queries.ts` porque el módulo tiene bastante superficie propia
 * y mezclarlo dejaría un fichero de setecientas líneas imposible de recorrer.
 * Las reglas son las mismas: `server-only`, una consulta por tabla agrupando en
 * memoria, y **nada de aquí lanza** — si la base falla se devuelve el estado
 * vacío y la página pinta un vacío honesto en vez de un stack trace.
 */
async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.warn(`[db/gym] ${label} falló, se devuelve el estado vacío:`, err);
    return fallback;
  }
}

/* ── Tipos compartidos con la UI ──────────────────────────────────────────── */

export type ExerciseRow = typeof exercises.$inferSelect;

export type SessionSet = {
  id: number;
  clientId: string | null;
  exerciseId: number | null;
  exercise: string;
  setIndex: number;
  kind: SetKind;
  reps: number | null;
  weightKg: number | null;
  loadSeconds: number | null;
  restSec: number | null;
  rpe: number | null;
  note: string | null;
  completedAt: number | null;
};

/**
 * Un ejercicio del plan de la sesión, con todo lo que hace falta para entrenarlo
 * **sin volver a pedir nada al servidor**: el objetivo, lo que hiciste la última
 * vez, el peso sugerido y los récords contra los que comparar. Ese "todo de
 * golpe" es lo que permite que la sesión funcione sin cobertura.
 */
export type PlannedExercise = {
  exerciseId: number;
  slug: string;
  name: string;
  muscleGroup: string;
  pattern: string;
  isBodyweight: boolean;
  restSec: number;
  /** Puesta a punto: altura del banco, agarre, número de la polea. */
  notes: string | null;
  targetSets: number;
  targetRepsMin: number;
  targetRepsMax: number;
  /** Series efectivas de la última vez que se hizo este ejercicio. */
  lastSets: GymSet[];
  lastDate: IsoDate | null;
  suggestedWeightKg: number | null;
  suggestUp: boolean;
  records: ExerciseRecords;
};

export type ActiveSession = {
  id: number;
  clientId: string | null;
  date: IsoDate;
  name: string;
  routineId: number | null;
  routineSlug: string | null;
  startedAt: number;
  sets: SessionSet[];
  plan: PlannedExercise[];
};

/* ── Catálogo y rutinas ───────────────────────────────────────────────────── */

export async function getExercises(): Promise<ExerciseRow[]> {
  return safe(
    "getExercises",
    () =>
      db
        .select()
        .from(exercises)
        .where(isNull(exercises.archivedAt))
        .orderBy(exercises.muscleGroup, exercises.name),
    [],
  );
}

export type RoutineWithExercises = {
  id: number;
  slug: string;
  name: string;
  notes: string | null;
  exercises: {
    exerciseId: number;
    slug: string;
    name: string;
    muscleGroup: string;
    position: number;
    targetSets: number;
    targetRepsMin: number;
    targetRepsMax: number;
  }[];
};

export async function getRoutines(): Promise<RoutineWithExercises[]> {
  return safe(
    "getRoutines",
    async () => {
      const rows = await db
        .select()
        .from(routines)
        .where(isNull(routines.archivedAt))
        .orderBy(routines.sortOrder, routines.id);

      if (rows.length === 0) return [];

      const items = await db
        .select({
          routineId: routineExercises.routineId,
          exerciseId: routineExercises.exerciseId,
          position: routineExercises.position,
          targetSets: routineExercises.targetSets,
          targetRepsMin: routineExercises.targetRepsMin,
          targetRepsMax: routineExercises.targetRepsMax,
          slug: exercises.slug,
          name: exercises.name,
          muscleGroup: exercises.muscleGroup,
        })
        .from(routineExercises)
        .innerJoin(exercises, eq(routineExercises.exerciseId, exercises.id))
        .where(
          inArray(
            routineExercises.routineId,
            rows.map((r) => r.id),
          ),
        )
        .orderBy(routineExercises.routineId, routineExercises.position);

      const byRoutine = new Map<number, RoutineWithExercises["exercises"]>();
      for (const item of items) {
        const list = byRoutine.get(item.routineId);
        const entry = {
          exerciseId: item.exerciseId,
          slug: item.slug,
          name: item.name,
          muscleGroup: item.muscleGroup,
          position: item.position,
          targetSets: item.targetSets,
          targetRepsMin: item.targetRepsMin,
          targetRepsMax: item.targetRepsMax,
        };
        if (list) list.push(entry);
        else byRoutine.set(item.routineId, [entry]);
      }

      return rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        notes: r.notes,
        exercises: byRoutine.get(r.id) ?? [],
      }));
    },
    [],
  );
}

/* ── El plan de una sesión ────────────────────────────────────────────────── */

/**
 * Para un conjunto de ejercicios, las series efectivas de la última sesión en la
 * que aparecieron, más sus récords históricos.
 *
 * Se resuelve con **dos** consultas para todos los ejercicios a la vez, no una
 * por ejercicio: con seis ejercicios y noventa días son unos cientos de filas,
 * así que agrupar en memoria es gratis y los viajes a la base no lo son.
 */
async function getExerciseContext(
  exerciseIds: number[],
  opts: { excludeWorkoutId?: number; days?: number } = {},
): Promise<Map<number, { lastSets: GymSet[]; lastDate: IsoDate | null; records: ExerciseRecords }>> {
  const result = new Map<
    number,
    { lastSets: GymSet[]; lastDate: IsoDate | null; records: ExerciseRecords }
  >();
  if (exerciseIds.length === 0) return result;

  const conditions = [
    inArray(workoutSets.exerciseId, exerciseIds),
    eq(workouts.status, "terminada"),
  ];
  if (opts.excludeWorkoutId != null) {
    conditions.push(ne(workouts.id, opts.excludeWorkoutId));
  }
  if (opts.days != null) {
    // Sin acotar, el histórico crecería sin límite con los años. La fecha va por
    // el reloj de Madrid, no por UTC: ver el comentario de lib/today.ts.
    conditions.push(gte(workouts.date, addDays(today(), -opts.days)));
  }

  const rows = await db
    .select({
      exerciseId: workoutSets.exerciseId,
      date: workouts.date,
      reps: workoutSets.reps,
      weightKg: workoutSets.weightKg,
      kind: workoutSets.kind,
    })
    .from(workoutSets)
    .innerJoin(workouts, eq(workoutSets.workoutId, workouts.id))
    .where(and(...conditions))
    .orderBy(desc(workouts.date));

  const byExercise = new Map<number, typeof rows>();
  for (const row of rows) {
    if (row.exerciseId == null) continue;
    const list = byExercise.get(row.exerciseId);
    if (list) list.push(row);
    else byExercise.set(row.exerciseId, [row]);
  }

  for (const id of exerciseIds) {
    const all = byExercise.get(id) ?? [];
    if (all.length === 0) {
      result.set(id, { lastSets: [], lastDate: null, records: NO_RECORDS });
      continue;
    }

    // Las filas vienen ordenadas por fecha descendente: la primera marca el día.
    const lastDate = all[0].date;
    const lastSets = all
      .filter((r) => r.date === lastDate && r.kind !== "calentamiento")
      .map((r) => ({ reps: r.reps, weightKg: r.weightKg, kind: r.kind }));

    const history: HistorySet[] = all.map((r) => ({
      date: r.date,
      reps: r.reps,
      weightKg: r.weightKg,
      kind: r.kind,
    }));

    result.set(id, { lastSets, lastDate, records: detectRecords(history) });
  }

  return result;
}

/**
 * El plan completo para arrancar una sesión desde una rutina. `routineSlug` a
 * `null` devuelve un plan vacío: una sesión libre, en la que los ejercicios se
 * eligen sobre la marcha.
 */
export async function getRoutinePlan(routineSlug: string | null): Promise<{
  routineId: number | null;
  name: string;
  plan: PlannedExercise[];
}> {
  const empty = { routineId: null, name: "Sesión libre", plan: [] as PlannedExercise[] };

  return safe(
    "getRoutinePlan",
    async () => {
      if (!routineSlug) return empty;

      const [routine] = await db
        .select()
        .from(routines)
        .where(eq(routines.slug, routineSlug))
        .limit(1);
      if (!routine) return empty;

      const items = await db
        .select({
          exerciseId: routineExercises.exerciseId,
          position: routineExercises.position,
          targetSets: routineExercises.targetSets,
          targetRepsMin: routineExercises.targetRepsMin,
          targetRepsMax: routineExercises.targetRepsMax,
          routineRestSec: routineExercises.restSec,
          slug: exercises.slug,
          name: exercises.name,
          muscleGroup: exercises.muscleGroup,
          pattern: exercises.pattern,
          isBodyweight: exercises.isBodyweight,
          defaultRestSec: exercises.defaultRestSec,
          equipment: exercises.equipment,
          notes: exercises.notes,
        })
        .from(routineExercises)
        .innerJoin(exercises, eq(routineExercises.exerciseId, exercises.id))
        .where(eq(routineExercises.routineId, routine.id))
        .orderBy(asc(routineExercises.position));

      const context = await getExerciseContext(
        items.map((i) => i.exerciseId),
        { days: 180 },
      );

      const plan: PlannedExercise[] = items.map((i) => {
        const ctx = context.get(i.exerciseId) ?? {
          lastSets: [],
          lastDate: null,
          records: NO_RECORDS,
        };
        // Los ejercicios de peso corporal no llevan sugerencia de carga.
        const suggestion = i.isBodyweight
          ? null
          : nextTargetWeight(ctx.lastSets, i.targetRepsMax, plateStep(i.equipment));

        return {
          exerciseId: i.exerciseId,
          slug: i.slug,
          name: i.name,
          muscleGroup: i.muscleGroup,
          pattern: i.pattern,
          isBodyweight: i.isBodyweight,
          restSec: i.routineRestSec ?? i.defaultRestSec,
          notes: i.notes,
          targetSets: i.targetSets,
          targetRepsMin: i.targetRepsMin,
          targetRepsMax: i.targetRepsMax,
          lastSets: ctx.lastSets,
          lastDate: ctx.lastDate,
          suggestedWeightKg: suggestion?.weightKg ?? null,
          suggestUp: suggestion?.suggestUp ?? false,
          records: ctx.records,
        };
      });

      return { routineId: routine.id, name: routine.name, plan };
    },
    empty,
  );
}

/**
 * El catálogo entero resuelto como plan: cada ejercicio con lo que hiciste la
 * última vez, el peso sugerido y sus récords.
 *
 * Se manda con la pantalla de sesión para que **cambiar un ejercicio sobre la
 * marcha funcione sin cobertura**: en el gimnasio, la máquina ocupada no espera a
 * que haya red. El coste es una consulta más (el contexto de los ~74 ejercicios
 * se resuelve de golpe, no uno por uno) y unas decenas de kilobytes en la carga.
 */
export async function getCatalogPlan(): Promise<PlannedExercise[]> {
  return safe(
    "getCatalogPlan",
    async () => {
      const rows = await db
        .select()
        .from(exercises)
        .where(isNull(exercises.archivedAt))
        .orderBy(exercises.muscleGroup, exercises.name);

      if (rows.length === 0) return [];

      const context = await getExerciseContext(
        rows.map((r) => r.id),
        { days: 180 },
      );

      return rows.map((e) => {
        const ctx = context.get(e.id) ?? {
          lastSets: [],
          lastDate: null,
          records: NO_RECORDS,
        };
        const suggestion = e.isBodyweight
          ? null
          : nextTargetWeight(ctx.lastSets, 12, plateStep(e.equipment));

        return {
          exerciseId: e.id,
          slug: e.slug,
          name: e.name,
          muscleGroup: e.muscleGroup,
          pattern: e.pattern,
          isBodyweight: e.isBodyweight,
          restSec: e.defaultRestSec,
          notes: e.notes,
          // Valores por defecto razonables: al meter un ejercicio a mano no hay
          // rutina que dicte ni series ni rango.
          targetSets: 3,
          targetRepsMin: 8,
          targetRepsMax: 12,
          lastSets: ctx.lastSets,
          lastDate: ctx.lastDate,
          suggestedWeightKg: suggestion?.weightKg ?? null,
          suggestUp: suggestion?.suggestUp ?? false,
          records: ctx.records,
        };
      });
    },
    [],
  );
}

/**
 * Salto de carga razonable al progresar, según el material.
 *
 * No es lo mismo subir una barra que una máquina: las mancuernas del gimnasio van
 * de dos en dos kilos, las máquinas y las poleas suelen tener pasos de cinco, y
 * una barra admite el disco de 1,25 por lado. Proponer +2,5 kg en todo haría que
 * la mitad de las sugerencias fueran imposibles de cargar.
 */
function plateStep(equipment: (typeof exercises.$inferSelect)["equipment"]): number {
  switch (equipment) {
    case "mancuernas":
    case "kettlebell":
      return 2;
    case "maquina":
    case "polea":
      return 5;
    case "banda":
    case "peso-corporal":
      return 1;
    default:
      return 2.5;
  }
}

/* ── La sesión en curso ───────────────────────────────────────────────────── */

export async function getActiveSession(): Promise<ActiveSession | null> {
  return safe(
    "getActiveSession",
    async () => {
      const [row] = await db
        .select()
        .from(workouts)
        .where(eq(workouts.status, "en-curso"))
        .orderBy(desc(workouts.startedAt))
        .limit(1);

      if (!row) return null;

      const sets = await db
        .select()
        .from(workoutSets)
        .where(eq(workoutSets.workoutId, row.id))
        .orderBy(asc(workoutSets.setIndex));

      const { plan } = await getRoutinePlan(row.routineSlug);

      return {
        id: row.id,
        clientId: row.clientId,
        date: row.date,
        name: row.name,
        routineId: row.routineId,
        routineSlug: row.routineSlug,
        startedAt: row.startedAt ?? row.createdAt,
        sets: sets.map(toSessionSet),
        plan,
      };
    },
    null,
  );
}

function toSessionSet(s: typeof workoutSets.$inferSelect): SessionSet {
  return {
    id: s.id,
    clientId: s.clientId,
    exerciseId: s.exerciseId,
    exercise: s.exercise,
    setIndex: s.setIndex,
    kind: s.kind,
    reps: s.reps,
    weightKg: s.weightKg,
    loadSeconds: s.loadSeconds,
    restSec: s.restSec,
    rpe: s.rpe,
    note: s.note,
    completedAt: s.completedAt,
  };
}

/* ── Sesiones ─────────────────────────────────────────────────────────────── */

export type WorkoutDetail = {
  id: number;
  date: IsoDate;
  name: string;
  status: string;
  routineSlug: string | null;
  startedAt: number | null;
  finishedAt: number | null;
  durationMin: number | null;
  notes: string | null;
  sets: (SessionSet & { muscleGroup: string | null; isBodyweight: boolean; slug: string | null })[];
  volume: number;
  workingSets: number;
};

export async function getWorkout(id: number): Promise<WorkoutDetail | null> {
  return safe(
    "getWorkout",
    async () => {
      const [row] = await db.select().from(workouts).where(eq(workouts.id, id)).limit(1);
      if (!row) return null;

      const sets = await db
        .select({
          set: workoutSets,
          muscleGroup: exercises.muscleGroup,
          isBodyweight: exercises.isBodyweight,
          slug: exercises.slug,
        })
        .from(workoutSets)
        .leftJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
        .where(eq(workoutSets.workoutId, id))
        .orderBy(asc(workoutSets.setIndex));

      const mapped = sets.map((r) => ({
        ...toSessionSet(r.set),
        muscleGroup: r.muscleGroup,
        isBodyweight: r.isBodyweight ?? false,
        slug: r.slug,
      }));

      return {
        id: row.id,
        date: row.date,
        name: row.name,
        status: row.status,
        routineSlug: row.routineSlug,
        startedAt: row.startedAt,
        finishedAt: row.finishedAt,
        durationMin: row.durationMin,
        notes: row.notes,
        sets: mapped,
        volume: sessionVolume(mapped),
        workingSets: workingSetCount(mapped),
      };
    },
    null,
  );
}

export type WorkoutSummaryRow = {
  id: number;
  date: IsoDate;
  name: string;
  routineSlug: string | null;
  durationMin: number | null;
  volume: number;
  workingSets: number;
  exerciseCount: number;
};

/** Sesiones terminadas, con su tonelaje ya calculado. */
export async function getWorkoutHistory(limit = 30): Promise<WorkoutSummaryRow[]> {
  return safe(
    "getWorkoutHistory",
    async () => {
      const rows = await db
        .select()
        .from(workouts)
        .where(eq(workouts.status, "terminada"))
        .orderBy(desc(workouts.date), desc(workouts.id))
        .limit(limit);

      if (rows.length === 0) return [];

      const sets = await db
        .select({
          workoutId: workoutSets.workoutId,
          exerciseId: workoutSets.exerciseId,
          reps: workoutSets.reps,
          weightKg: workoutSets.weightKg,
          kind: workoutSets.kind,
        })
        .from(workoutSets)
        .where(
          inArray(
            workoutSets.workoutId,
            rows.map((r) => r.id),
          ),
        );

      const byWorkout = new Map<number, typeof sets>();
      for (const s of sets) {
        const list = byWorkout.get(s.workoutId);
        if (list) list.push(s);
        else byWorkout.set(s.workoutId, [s]);
      }

      return rows.map((r) => {
        const own = byWorkout.get(r.id) ?? [];
        return {
          id: r.id,
          date: r.date,
          name: r.name,
          routineSlug: r.routineSlug,
          durationMin: r.durationMin,
          volume: sessionVolume(own),
          workingSets: workingSetCount(own),
          exerciseCount: new Set(own.map((s) => s.exerciseId)).size,
        };
      });
    },
    [],
  );
}

/* ── Progresión de un ejercicio ───────────────────────────────────────────── */

export type ExerciseHistory = {
  exercise: ExerciseRow;
  sets: HistorySet[];
  records: ExerciseRecords;
  /** Series agrupadas por sesión, de la más reciente a la más antigua. */
  sessions: { date: IsoDate; workoutId: number; sets: GymSet[] }[];
};

export async function getExerciseHistory(slug: string): Promise<ExerciseHistory | null> {
  return safe(
    "getExerciseHistory",
    async () => {
      const [exercise] = await db
        .select()
        .from(exercises)
        .where(eq(exercises.slug, slug))
        .limit(1);
      if (!exercise) return null;

      const rows = await db
        .select({
          workoutId: workoutSets.workoutId,
          date: workouts.date,
          reps: workoutSets.reps,
          weightKg: workoutSets.weightKg,
          kind: workoutSets.kind,
        })
        .from(workoutSets)
        .innerJoin(workouts, eq(workoutSets.workoutId, workouts.id))
        .where(
          and(eq(workoutSets.exerciseId, exercise.id), eq(workouts.status, "terminada")),
        )
        .orderBy(desc(workouts.date), asc(workoutSets.setIndex));

      const sets: HistorySet[] = rows.map((r) => ({
        date: r.date,
        reps: r.reps,
        weightKg: r.weightKg,
        kind: r.kind,
      }));

      const byDate = new Map<string, { date: IsoDate; workoutId: number; sets: GymSet[] }>();
      for (const r of rows) {
        const entry = byDate.get(r.date);
        const set = { reps: r.reps, weightKg: r.weightKg, kind: r.kind };
        if (entry) entry.sets.push(set);
        else byDate.set(r.date, { date: r.date, workoutId: r.workoutId, sets: [set] });
      }

      return {
        exercise,
        sets,
        records: detectRecords(sets),
        sessions: [...byDate.values()],
      };
    },
    null,
  );
}

/* ── Récords de todo el catálogo ──────────────────────────────────────────── */

export type PersonalRecord = {
  slug: string;
  name: string;
  muscleGroup: string;
  isBodyweight: boolean;
  records: ExerciseRecords;
};

export async function getPersonalRecords(): Promise<PersonalRecord[]> {
  return safe(
    "getPersonalRecords",
    async () => {
      const rows = await db
        .select({
          exerciseId: workoutSets.exerciseId,
          slug: exercises.slug,
          name: exercises.name,
          muscleGroup: exercises.muscleGroup,
          isBodyweight: exercises.isBodyweight,
          date: workouts.date,
          reps: workoutSets.reps,
          weightKg: workoutSets.weightKg,
          kind: workoutSets.kind,
        })
        .from(workoutSets)
        .innerJoin(workouts, eq(workoutSets.workoutId, workouts.id))
        .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
        .where(eq(workouts.status, "terminada"));

      const byExercise = new Map<
        string,
        { meta: Omit<PersonalRecord, "records">; sets: HistorySet[] }
      >();

      for (const r of rows) {
        const entry = byExercise.get(r.slug);
        const set: HistorySet = {
          date: r.date,
          reps: r.reps,
          weightKg: r.weightKg,
          kind: r.kind,
        };
        if (entry) entry.sets.push(set);
        else
          byExercise.set(r.slug, {
            meta: {
              slug: r.slug,
              name: r.name,
              muscleGroup: r.muscleGroup,
              isBodyweight: r.isBodyweight,
            },
            sets: [set],
          });
      }

      return [...byExercise.values()]
        .map(({ meta, sets }) => ({ ...meta, records: detectRecords(sets) }))
        // Sin récord de peso no hay nada que enseñar (peso corporal, por ejemplo).
        .filter((r) => r.records.bestE1rm !== null)
        .sort((a, b) => (b.records.bestE1rm?.value ?? 0) - (a.records.bestE1rm?.value ?? 0));
    },
    [],
  );
}

/* ── Resumen para la portada ──────────────────────────────────────────────── */

export type GymSummary = {
  sessions30d: number;
  volume7d: number;
  volumePrev4wAvg: number;
  streakWeeks: number;
  lastDate: IsoDate | null;
  lastName: string | null;
  totalSessions: number;
  /** Tonelaje por día del último año, para el calendario. */
  volumeByDate: [IsoDate, number][];
  /** Sesión de cada día, para enlazar desde el calendario. */
  sessionsByDate: [IsoDate, { id: number; name: string }][];
  /** Sesiones por semana de las últimas 12. */
  weeks: { weekStart: IsoDate; sessions: number }[];
  /** Tonelaje y sesiones por semana del último año, para la gráfica. */
  weeklyVolume: { weekStart: IsoDate; volume: number; sessions: number }[];
  /** Volumen de la semana por grupo muscular. */
  muscleWeek: { muscleGroup: string; volume: number; sets: number }[];
  /** Media semanal de las cuatro semanas anteriores, por grupo muscular. */
  musclePrev: { muscleGroup: string; volume: number; sets: number }[];
};

const EMPTY_SUMMARY: GymSummary = {
  sessions30d: 0,
  volume7d: 0,
  volumePrev4wAvg: 0,
  streakWeeks: 0,
  lastDate: null,
  lastName: null,
  totalSessions: 0,
  volumeByDate: [],
  sessionsByDate: [],
  weeks: [],
  weeklyVolume: [],
  muscleWeek: [],
  musclePrev: [],
};

export async function getGymSummary(today: IsoDate): Promise<GymSummary> {
  return safe(
    "getGymSummary",
    async () => {
      const yearAgo = addDays(today, -364);

      const sessionRows = await db
        .select({ id: workouts.id, date: workouts.date, name: workouts.name })
        .from(workouts)
        .where(and(eq(workouts.status, "terminada"), gte(workouts.date, yearAgo)))
        .orderBy(desc(workouts.date));

      const [{ total }] = await db
        .select({ total: sql<number>`count(*)` })
        .from(workouts)
        .where(eq(workouts.status, "terminada"));

      if (sessionRows.length === 0) {
        return { ...EMPTY_SUMMARY, totalSessions: Number(total ?? 0) };
      }

      const setRows = await db
        .select({
          date: workouts.date,
          reps: workoutSets.reps,
          weightKg: workoutSets.weightKg,
          kind: workoutSets.kind,
          muscleGroup: exercises.muscleGroup,
        })
        .from(workoutSets)
        .innerJoin(workouts, eq(workoutSets.workoutId, workouts.id))
        .leftJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
        .where(and(eq(workouts.status, "terminada"), gte(workouts.date, yearAgo)));

      const dates = sessionRows.map((r) => r.date);
      const sinceWeek = addDays(today, -6);
      const prevFrom = addDays(today, -34);
      const prevTo = addDays(today, -7);

      const thisWeek = setRows.filter((r) => r.date >= sinceWeek);
      const prev4w = setRows.filter((r) => r.date >= prevFrom && r.date <= prevTo);

      const volumeMap = new Map<IsoDate, number>();
      for (const r of setRows) {
        if (r.kind === "calentamiento") continue;
        const volume = (r.reps ?? 0) * (r.weightKg ?? 0);
        volumeMap.set(r.date, (volumeMap.get(r.date) ?? 0) + volume);
      }

      const prevMuscle = volumeByMuscle(prev4w);

      return {
        sessions30d: dates.filter((d) => d >= addDays(today, -29)).length,
        volume7d: sessionVolume(thisWeek),
        volumePrev4wAvg: sessionVolume(prev4w) / 4,
        streakWeeks: weekStreak(dates, today, 3),
        lastDate: sessionRows[0].date,
        lastName: sessionRows[0].name,
        totalSessions: Number(total ?? 0),
        volumeByDate: [...volumeMap.entries()].sort((a, b) => a[0].localeCompare(b[0])),
        // Si hubo dos sesiones el mismo día, el calendario enlaza a la última.
        sessionsByDate: sessionRows.map(
          (r) => [r.date, { id: r.id, name: r.name }] as [IsoDate, { id: number; name: string }],
        ),
        weeks: sessionsPerWeek(dates, today, 12),
        weeklyVolume: weeklyVolumeSeries(volumeMap, dates, today, 52),
        muscleWeek: volumeByMuscle(thisWeek),
        // Media semanal, para comparar contra la semana en curso.
        musclePrev: prevMuscle.map((m) => ({
          ...m,
          volume: m.volume / 4,
          sets: m.sets / 4,
        })),
      };
    },
    EMPTY_SUMMARY,
  );
}

/**
 * Tonelaje y sesiones agrupados por semana ISO, incluyendo las semanas a cero.
 *
 * Los ceros son la mitad del mensaje: una semana sin entrenar tiene que verse
 * como un hueco, no desaparecer del eje y dejar dos semanas separadas pegadas
 * como si fueran consecutivas.
 */
function weeklyVolumeSeries(
  volumeByDate: Map<IsoDate, number>,
  dates: IsoDate[],
  today: IsoDate,
  weeks: number,
): { weekStart: IsoDate; volume: number; sessions: number }[] {
  const volume = new Map<IsoDate, number>();
  for (const [date, v] of volumeByDate) {
    const start = weekStart(date);
    volume.set(start, (volume.get(start) ?? 0) + v);
  }

  const sessions = new Map<IsoDate, number>();
  for (const date of dates) {
    const start = weekStart(date);
    sessions.set(start, (sessions.get(start) ?? 0) + 1);
  }

  const current = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(current, -(weeks - 1 - i) * 7);
    return {
      weekStart: start,
      volume: volume.get(start) ?? 0,
      sessions: sessions.get(start) ?? 0,
    };
  });
}

/** Última serie efectiva por ejercicio, para el resumen "la última vez". */
export async function getLastTopSets(
  exerciseIds: number[],
): Promise<Map<number, { set: GymSet; date: IsoDate }>> {
  const out = new Map<number, { set: GymSet; date: IsoDate }>();
  const context = await safe(
    "getLastTopSets",
    () => getExerciseContext(exerciseIds, { days: 365 }),
    new Map(),
  );

  for (const [id, ctx] of context) {
    const best = topSet(ctx.lastSets);
    if (best && ctx.lastDate) out.set(id, { set: best, date: ctx.lastDate });
  }
  return out;
}
