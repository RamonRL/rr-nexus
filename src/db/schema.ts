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

/* ── Gimnasio ──────────────────────────────────────────────────────────────
 *
 * El módulo más grande del sistema, y el único pensado para usarse con el móvil
 * en la mano, entre series. Eso explica dos decisiones que se repiten aquí:
 *
 * 1. **`clientId` en `workouts` y `workout_sets`.** Cada serie nace en el móvil
 *    con un UUID propio, antes de que exista red. El servidor escribe con
 *    `ON CONFLICT DO UPDATE` sobre ese id, así que reintentar una sincronización
 *    es gratis y un doble toque no duplica. Es lo que permite entrenar sin
 *    cobertura y subirlo después.
 *
 * 2. **Catálogo de ejercicios en vez de texto libre.** Sin `exercises` no hay
 *    forma fiable de sumar volumen por grupo muscular ni de saber si un récord
 *    de "Press banca" y otro de "press de banca" son el mismo. Las filas viejas
 *    conservan su texto en `workout_sets.exercise`, así que nada se pierde.
 */

/** Qué músculo trabaja principalmente un ejercicio. */
export const MUSCLE_GROUPS = [
  "pecho",
  "espalda",
  "hombros",
  "biceps",
  "triceps",
  "cuadriceps",
  "femoral",
  "gluteo",
  "gemelo",
  "core",
  "antebrazo",
] as const;

/** Patrón de movimiento. Sirve para detectar desequilibrios empuje/tracción. */
export const MOVEMENT_PATTERNS = [
  "empuje-horizontal",
  "empuje-vertical",
  "traccion-horizontal",
  "traccion-vertical",
  "sentadilla",
  "bisagra",
  "zancada",
  "aislamiento",
  "core",
] as const;

export const EQUIPMENT = [
  "barra",
  "mancuernas",
  "maquina",
  "polea",
  "peso-corporal",
  "kettlebell",
  "banda",
] as const;

/** Tipos de serie. El tipo decide si la serie cuenta para volumen y récords. */
export const SET_KINDS = ["calentamiento", "efectiva", "fallo", "dropset"] as const;

export const WORKOUT_STATUSES = ["en-curso", "terminada", "descartada"] as const;

export const exercises = sqliteTable(
  "exercises",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    muscleGroup: text("muscle_group", { enum: MUSCLE_GROUPS }).notNull(),
    pattern: text("pattern", { enum: MOVEMENT_PATTERNS }).notNull(),
    equipment: text("equipment", { enum: EQUIPMENT }).notNull(),
    /**
     * El peso registrado es lastre añadido, no la carga total. Sin esta bandera,
     * unas dominadas a peso corporal se guardan como 0 kg y se pintan como un
     * guion, que es el bug que tiene la página hoy.
     */
    isBodyweight: integer("is_bodyweight", { mode: "boolean" })
      .notNull()
      .default(false),
    /** Descanso sugerido en segundos. Un básico pesado no descansa como un curl. */
    defaultRestSec: integer("default_rest_sec").notNull().default(120),
    /**
     * Notas de puesta a punto: altura del banco, agarre, número de la polea.
     * Van en el ejercicio y no en la serie porque son constantes entre sesiones —
     * es justo lo que uno no recuerda al volver dos semanas después.
     */
    notes: text("notes"),
    /** Dado de alta por el usuario, no venido del catálogo inicial. */
    isCustom: integer("is_custom", { mode: "boolean" }).notNull().default(false),
    /** Los ejercicios no se borran: el histórico tiene que seguir teniendo sentido. */
    archivedAt: integer("archived_at"),
    createdAt: integer("created_at").notNull().default(now),
  },
  (t) => [index("exercises_muscle").on(t.muscleGroup)],
);

export const routines = sqliteTable("routines", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  notes: text("notes"),
  sortOrder: integer("sort_order").notNull().default(0),
  archivedAt: integer("archived_at"),
  createdAt: integer("created_at").notNull().default(now),
});

export const routineExercises = sqliteTable(
  "routine_exercises",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    routineId: integer("routine_id")
      .notNull()
      .references(() => routines.id, { onDelete: "cascade" }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    targetSets: integer("target_sets").notNull().default(3),
    /**
     * Rango de repeticiones objetivo. Es un rango y no un número porque la
     * progresión consiste en subir de peso cuando cierras el extremo alto en
     * todas las series.
     */
    targetRepsMin: integer("target_reps_min").notNull().default(8),
    targetRepsMax: integer("target_reps_max").notNull().default(12),
    restSec: integer("rest_sec"),
    notes: text("notes"),
  },
  (t) => [uniqueIndex("routine_exercises_position").on(t.routineId, t.position)],
);

export const workouts = sqliteTable(
  "workouts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** UUID generado en el móvil. Permite crear la sesión sin red. */
    clientId: text("client_id").unique(),
    date: text("date").notNull(),
    routineId: integer("routine_id").references(() => routines.id, {
      onDelete: "set null",
    }),
    /** Se conserva por las sesiones sembradas antes de existir `routines`. */
    routineSlug: text("routine_slug"),
    name: text("name").notNull(),
    status: text("status", { enum: WORKOUT_STATUSES })
      .notNull()
      .default("terminada"),
    /** Instantes reales, en epoch de segundos. */
    startedAt: integer("started_at"),
    finishedAt: integer("finished_at"),
    /** Derivado de los instantes al cerrar; se guarda para no recalcularlo. */
    durationMin: integer("duration_min"),
    notes: text("notes"),
    createdAt: integer("created_at").notNull().default(now),
  },
  (t) => [index("workouts_date").on(t.date), index("workouts_status").on(t.status)],
);

export const workoutSets = sqliteTable(
  "workout_sets",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    workoutId: integer("workout_id")
      .notNull()
      .references(() => workouts.id, { onDelete: "cascade" }),
    /** UUID generado en el móvil; la clave de idempotencia de la sincronización. */
    clientId: text("client_id"),
    exerciseId: integer("exercise_id").references(() => exercises.id, {
      onDelete: "set null",
    }),
    /** Nombre desnormalizado: sobrevive a que se archive el ejercicio. */
    exercise: text("exercise").notNull(),
    setIndex: integer("set_index").notNull(),
    kind: text("kind", { enum: SET_KINDS }).notNull().default("efectiva"),
    reps: integer("reps"),
    weightKg: real("weight_kg"),
    /** Tiempo bajo carga en segundos, si se cronometró la serie. */
    loadSeconds: integer("load_seconds"),
    /** Descanso *previo* a esta serie, en segundos. */
    restSec: integer("rest_sec"),
    /**
     * Esfuerzo percibido, 1–10. La app no lo pide (decisión de producto), pero
     * las sesiones sembradas lo traen y se muestra donde exista.
     */
    rpe: real("rpe"),
    note: text("note"),
    completedAt: integer("completed_at"),
  },
  (t) => [
    uniqueIndex("workout_sets_client").on(t.workoutId, t.clientId),
    index("workout_sets_workout").on(t.workoutId),
    // Para la progresión de carga de un ejercicio a lo largo del tiempo.
    index("workout_sets_exercise").on(t.exerciseId, t.workoutId),
  ],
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
