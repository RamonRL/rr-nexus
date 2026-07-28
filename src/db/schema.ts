import { sql } from "drizzle-orm";
import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/**
 * Esquema de RR Nexus sobre libSQL.
 *
 * Dos decisiones que recorren todo el fichero:
 *
 * 1. **Fechas como TEXT `YYYY-MM-DD`.** Un registro de peso o de hábito pertenece
 *    a un día del calendario, no a un instante: guardarlo como timestamp obliga a
 *    pelearse con zonas horarias cada vez que se agrupa por día. Los instantes
 *    reales (creado, actualizado) sí van como epoch en segundos.
 *
 * 2. **Claves naturales donde existen.** `habit_entries` es única por
 *    (hábito, día) y `body_metrics` tiene el día como clave primaria. Eso hace
 *    que las escrituras sean idempotentes con `ON CONFLICT DO UPDATE`: pulsar dos
 *    veces no duplica nada.
 */

const now = sql`(unixepoch())`;

/* ── Hábitos ─────────────────────────────────────────────────────────────── */

export const habits = sqliteTable("habits", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  /** Nombre de un icono de lucide, resuelto en el cliente. */
  icon: text("icon").notNull().default("Repeat"),
  cadence: text("cadence", { enum: ["diario", "semanal"] })
    .notNull()
    .default("diario"),
  /** Cuántos días a la semana cuenta como cumplido. 7 = todos los días. */
  targetPerWeek: integer("target_per_week").notNull().default(7),
  sortOrder: integer("sort_order").notNull().default(0),
  /** Los hábitos no se borran, se archivan: el histórico sigue teniendo sentido. */
  archivedAt: integer("archived_at"),
  createdAt: integer("created_at").notNull().default(now),
});

export const habitEntries = sqliteTable(
  "habit_entries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    habitId: integer("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    /** `YYYY-MM-DD`. */
    date: text("date").notNull(),
    done: integer("done", { mode: "boolean" }).notNull().default(true),
    note: text("note"),
    updatedAt: integer("updated_at").notNull().default(now),
  },
  (t) => [
    uniqueIndex("habit_entries_habit_date").on(t.habitId, t.date),
    index("habit_entries_date").on(t.date),
  ],
);

/* ── Salud ───────────────────────────────────────────────────────────────── */

export const bodyMetrics = sqliteTable("body_metrics", {
  /** `YYYY-MM-DD` como clave primaria: un registro por día, idempotente. */
  date: text("date").primaryKey(),
  weightKg: real("weight_kg"),
  bodyFatPct: real("body_fat_pct"),
  restingHr: integer("resting_hr"),
  sleepHours: real("sleep_hours"),
  note: text("note"),
  updatedAt: integer("updated_at").notNull().default(now),
});

/* ── Gimnasio ────────────────────────────────────────────────────────────── */

export const workouts = sqliteTable(
  "workouts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    date: text("date").notNull(),
    /** Rutina de la que sale la sesión, si venía de una. */
    routineSlug: text("routine_slug"),
    name: text("name").notNull(),
    durationMin: integer("duration_min"),
    notes: text("notes"),
    createdAt: integer("created_at").notNull().default(now),
  },
  (t) => [index("workouts_date").on(t.date)],
);

export const workoutSets = sqliteTable(
  "workout_sets",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    workoutId: integer("workout_id")
      .notNull()
      .references(() => workouts.id, { onDelete: "cascade" }),
    exercise: text("exercise").notNull(),
    setIndex: integer("set_index").notNull(),
    reps: integer("reps"),
    weightKg: real("weight_kg"),
    /** Esfuerzo percibido, 1–10. Sin esto la progresión de carga no dice nada. */
    rpe: real("rpe"),
  },
  (t) => [index("workout_sets_workout").on(t.workoutId)],
);

/* ── Mente ───────────────────────────────────────────────────────────────── */

export const journalEntries = sqliteTable(
  "journal_entries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    date: text("date").notNull(),
    kind: text("kind", {
      enum: ["aprendizaje", "error", "decision", "nota"],
    })
      .notNull()
      .default("nota"),
    title: text("title").notNull(),
    body: text("body"),
    createdAt: integer("created_at").notNull().default(now),
  },
  (t) => [index("journal_entries_date").on(t.date)],
);

export const goals = sqliteTable("goals", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  /** Trimestre o año: `2026-Q3`, `2026`. */
  period: text("period").notNull(),
  /** Módulo al que pertenece la meta, por su href. */
  module: text("module"),
  /** Qué se mide. Sin métrica no es un objetivo, es un deseo. */
  metric: text("metric").notNull(),
  target: real("target").notNull(),
  current: real("current").notNull().default(0),
  status: text("status", { enum: ["activo", "logrado", "abandonado"] })
    .notNull()
    .default("activo"),
  createdAt: integer("created_at").notNull().default(now),
});

/* ── Primitivas del hub ──────────────────────────────────────────────────── */

/**
 * Estado de UI y preferencias, con clave libre y valor JSON. Es el patrón
 * `app_store` de rr-finance: sirve para que una preferencia siga al usuario
 * entre dispositivos sin inventar una tabla por cada ajuste.
 */
export const appStore = sqliteTable("app_store", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at").notNull().default(now),
});

/**
 * El registro de actividad transversal: cualquier módulo que escriba algo deja
 * también una fila aquí. Es lo que alimenta el feed del panel y lo que hace que
 * el nexus se sienta como un sistema vivo en vez de doce silos.
 */
export const activityLog = sqliteTable(
  "activity_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Epoch en segundos: aquí sí importa el instante. */
    at: integer("at").notNull().default(now),
    /** href del módulo, para poder enlazar de vuelta y pintar su hue. */
    module: text("module").notNull(),
    kind: text("kind").notNull(),
    /** Una línea legible. Es lo que se muestra tal cual en el feed. */
    summary: text("summary").notNull(),
    /** Id de la fila que originó el apunte, si aplica. */
    refId: text("ref_id"),
  },
  (t) => [index("activity_log_at").on(t.at)],
);
