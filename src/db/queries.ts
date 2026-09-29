import "server-only";
import { and, desc, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLog,
  bodyMetrics,
  foodPreferences,
  homeLunches,
  goals,
  habitEntries,
  habits,
  journalEntries,
  workouts,
  workoutSets,
} from "@/db/schema";
import {
  addDays,
  computeStreak,
  type IsoDate,
  longestStreak,
  trend,
  weeklyAdherence,
} from "@/lib/metrics";

/**
 * Lecturas de la base de datos.
 *
 * Regla de la casa: **nada de aquí lanza**. Si la base no está creada, la URL
 * está mal o Turso no responde, se devuelve el estado vacío. El panel de un
 * sistema operativo personal no puede quedarse en blanco con un stack trace
 * porque falte una variable de entorno, y el build no puede romperse por eso.
 */
async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    console.warn(`[db] ${label} falló, se devuelve el estado vacío:`, err);
    return fallback;
  }
}

/* ── Hábitos ─────────────────────────────────────────────────────────────── */

export type HabitWithHistory = {
  id: number;
  slug: string;
  name: string;
  icon: string;
  targetPerWeek: number;
  /** Fechas cumplidas dentro de la ventana consultada. */
  doneDates: IsoDate[];
  doneToday: boolean;
  streak: number;
  best: number;
  adherence: { done: number; target: number; pct: number };
};

/**
 * Hábitos activos con su historial de los últimos `days` días.
 *
 * Se traen todas las entradas de la ventana en **una** consulta y se agrupan en
 * memoria: con doce hábitos y ocho semanas son unos cientos de filas, así que una
 * consulta por hábito sería gratuita en complejidad y caro en viajes a la base.
 */
export async function getHabits(
  today: IsoDate,
  days = 56,
): Promise<HabitWithHistory[]> {
  return safe(
    "getHabits",
    async () => {
      const since = addDays(today, -(days - 1));

      const rows = await db
        .select()
        .from(habits)
        .where(isNull(habits.archivedAt))
        .orderBy(habits.sortOrder, habits.id);

      if (rows.length === 0) return [];

      const entries = await db
        .select({
          habitId: habitEntries.habitId,
          date: habitEntries.date,
          done: habitEntries.done,
        })
        .from(habitEntries)
        .where(
          and(
            inArray(
              habitEntries.habitId,
              rows.map((h) => h.id),
            ),
            gte(habitEntries.date, since),
          ),
        );

      const byHabit = new Map<number, Set<IsoDate>>();
      for (const e of entries) {
        if (!e.done) continue;
        let set = byHabit.get(e.habitId);
        if (!set) {
          set = new Set();
          byHabit.set(e.habitId, set);
        }
        set.add(e.date);
      }

      return rows.map((h) => {
        const done = byHabit.get(h.id) ?? new Set<IsoDate>();
        return {
          id: h.id,
          slug: h.slug,
          name: h.name,
          icon: h.icon,
          targetPerWeek: h.targetPerWeek,
          doneDates: [...done].sort(),
          doneToday: done.has(today),
          streak: computeStreak(done, today),
          best: longestStreak(done),
          adherence: weeklyAdherence(done, today, h.targetPerWeek),
        };
      });
    },
    [],
  );
}

/* ── Salud ───────────────────────────────────────────────────────────────── */

export type BodySummary = {
  latestWeight: number | null;
  latestDate: IsoDate | null;
  direction: "sube" | "baja" | "estable";
  delta: number;
  samples: number;
};

export async function getBodySummary(today: IsoDate, days = 60): Promise<BodySummary> {
  const empty: BodySummary = {
    latestWeight: null,
    latestDate: null,
    direction: "estable",
    delta: 0,
    samples: 0,
  };

  return safe(
    "getBodySummary",
    async () => {
      const rows = await db
        .select({ date: bodyMetrics.date, weightKg: bodyMetrics.weightKg })
        .from(bodyMetrics)
        .where(gte(bodyMetrics.date, addDays(today, -(days - 1))))
        .orderBy(bodyMetrics.date);

      const weighed = rows.filter(
        (r): r is { date: string; weightKg: number } => r.weightKg !== null,
      );
      if (weighed.length === 0) return empty;

      const last = weighed[weighed.length - 1];
      const t = trend(weighed.map((r) => r.weightKg));
      return {
        latestWeight: last.weightKg,
        latestDate: last.date,
        direction: t.direction,
        delta: t.delta,
        samples: weighed.length,
      };
    },
    empty,
  );
}

/** Serie de pesajes, de más reciente a más antiguo, para la tabla de Salud. */
export async function getBodyHistory(today: IsoDate, days = 60) {
  return safe(
    "getBodyHistory",
    () =>
      db
        .select()
        .from(bodyMetrics)
        .where(gte(bodyMetrics.date, addDays(today, -(days - 1))))
        .orderBy(desc(bodyMetrics.date)),
    [] as (typeof bodyMetrics.$inferSelect)[],
  );
}

/* ── Gimnasio ────────────────────────────────────────────────────────────── */

export type WorkoutWithSets = typeof workouts.$inferSelect & {
  sets: (typeof workoutSets.$inferSelect)[];
};

/** Sesiones recientes con sus series, en una consulta por tabla. */
export async function getRecentWorkouts(limit = 6): Promise<WorkoutWithSets[]> {
  return safe(
    "getRecentWorkouts",
    async () => {
      const rows = await db
        .select()
        .from(workouts)
        .orderBy(desc(workouts.date), desc(workouts.id))
        .limit(limit);

      if (rows.length === 0) return [];

      const sets = await db
        .select()
        .from(workoutSets)
        .where(
          inArray(
            workoutSets.workoutId,
            rows.map((w) => w.id),
          ),
        )
        .orderBy(workoutSets.workoutId, workoutSets.setIndex);

      const byWorkout = new Map<number, (typeof workoutSets.$inferSelect)[]>();
      for (const s of sets) {
        const list = byWorkout.get(s.workoutId);
        if (list) list.push(s);
        else byWorkout.set(s.workoutId, [s]);
      }

      return rows.map((w) => ({ ...w, sets: byWorkout.get(w.id) ?? [] }));
    },
    [],
  );
}

/* ── Objetivos y diario ──────────────────────────────────────────────────── */

export async function getGoals() {
  return safe(
    "getGoals",
    () => db.select().from(goals).orderBy(desc(goals.period), goals.id),
    [] as (typeof goals.$inferSelect)[],
  );
}

export async function getJournalEntries(limit = 20) {
  return safe(
    "getJournalEntries",
    () =>
      db
        .select()
        .from(journalEntries)
        .orderBy(desc(journalEntries.date), desc(journalEntries.id))
        .limit(limit),
    [] as (typeof journalEntries.$inferSelect)[],
  );
}

/* ── Contadores para el marcador de sistemas ─────────────────────────────── */

export type ModuleCounts = {
  workouts30d: number;
  journal30d: number;
  activeGoals: number;
};

export async function getModuleCounts(today: IsoDate): Promise<ModuleCounts> {
  const empty: ModuleCounts = { workouts30d: 0, journal30d: 0, activeGoals: 0 };

  return safe(
    "getModuleCounts",
    async () => {
      const since = addDays(today, -29);
      const count = sql<number>`count(*)`;

      const [w, j, g] = await Promise.all([
        db.select({ n: count }).from(workouts).where(gte(workouts.date, since)),
        db
          .select({ n: count })
          .from(journalEntries)
          .where(gte(journalEntries.date, since)),
        db.select({ n: count }).from(goals).where(sql`${goals.status} = 'activo'`),
      ]);

      return {
        workouts30d: Number(w[0]?.n ?? 0),
        journal30d: Number(j[0]?.n ?? 0),
        activeGoals: Number(g[0]?.n ?? 0),
      };
    },
    empty,
  );
}

/* ── Feed de actividad ───────────────────────────────────────────────────── */

export type ActivityRow = {
  id: number;
  at: number;
  module: string;
  kind: string;
  summary: string;
};

export async function getRecentActivity(limit = 8): Promise<ActivityRow[]> {
  return safe(
    "getRecentActivity",
    () =>
      db
        .select({
          id: activityLog.id,
          at: activityLog.at,
          module: activityLog.module,
          kind: activityLog.kind,
          summary: activityLog.summary,
        })
        .from(activityLog)
        .orderBy(desc(activityLog.at), desc(activityLog.id))
        .limit(limit),
    [],
  );
}

/**
 * Deja constancia de algo en el registro transversal. Se llama desde las Server
 * Actions de cualquier módulo, y falla en silencio: no apuntar en el feed no
 * puede tumbar la escritura real que sí importaba.
 */
export async function logActivity(entry: {
  module: string;
  kind: string;
  summary: string;
  refId?: string;
}): Promise<void> {
  await safe(
    "logActivity",
    async () => {
      await db.insert(activityLog).values({
        module: entry.module,
        kind: entry.kind,
        summary: entry.summary,
        refId: entry.refId,
      });
    },
    undefined,
  );
}

/* ── Nutrición ───────────────────────────────────────────────────────────── */

/** Veredicto por slug de alimento. Lo que no aparece es "me da igual". */
export async function getFoodPreferences(): Promise<Record<string, "si" | "no">> {
  return safe(
    "getFoodPreferences",
    async () => {
      const rows = await db.select().from(foodPreferences);
      return Object.fromEntries(rows.map((r) => [r.slug, r.verdict]));
    },
    {},
  );
}

/** Los días entre `from` y `to` (incluidos) en que se come en casa. */
export async function getHomeLunches(from: IsoDate, to: IsoDate): Promise<IsoDate[]> {
  return safe(
    "getHomeLunches",
    async () => {
      const rows = await db
        .select({ date: homeLunches.date })
        .from(homeLunches)
        .where(and(gte(homeLunches.date, from), lte(homeLunches.date, to)));
      return rows.map((r) => r.date);
    },
    [],
  );
}
