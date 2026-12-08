import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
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

/* ── Nutrición ───────────────────────────────────────────────────────────── */

/**
 * Qué alimentos entran en el plan y cuáles no. El catálogo vive en
 * `src/lib/foods.ts`; aquí solo se guarda el veredicto, por slug. "Me da igual"
 * es la ausencia de fila, así que volver a neutro es un borrado.
 */
export const FOOD_VERDICTS = ["si", "no"] as const;

export const foodPreferences = sqliteTable("food_preferences", {
  slug: text("slug").primaryKey(),
  verdict: text("verdict", { enum: FOOD_VERDICTS }).notNull(),
  updatedAt: integer("updated_at").notNull().default(now),
});

/**
 * Días laborables en que se come en casa y no en la cantina. La fila existe o
 * no existe: por defecto se va a la oficina. Decide qué comidas entran en la
 * lista de la compra.
 */
export const homeLunches = sqliteTable("home_lunches", {
  date: text("date").primaryKey(),
  createdAt: integer("created_at").notNull().default(now),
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
    /**
     * El `href` del módulo del que habla la entrada, o nulo.
     *
     * Hace de etiqueta, y por eso no hay tabla de etiquetas: los módulos ya
     * existen, tienen nombre, icono y tono, y son la única fuente de verdad de
     * la navegación. Una etiqueta de texto libre acaba siendo tres etiquetas
     * para la misma cosa.
     */
    module: text("module"),
    /** Ánimo del día, de 1 a 5. Opcional: un diario no es un formulario. */
    mood: integer("mood"),
    /**
     * Cuándo toca revisar una decisión, en epoch. Solo lo usan las de tipo
     * `decision`: una decisión sin fecha de revisión es una nota.
     */
    reviewAt: integer("review_at"),
    /** Cómo salió, escrito el día que se cierra. */
    outcome: text("outcome"),
    verdict: text("verdict", { enum: ["acertada", "fallida", "sin-datos"] }),
    createdAt: integer("created_at").notNull().default(now),
    updatedAt: integer("updated_at"),
  },
  (t) => [
    index("journal_entries_date").on(t.date),
    // La cola de decisiones pendientes se ordena por aquí.
    index("journal_entries_review").on(t.reviewAt),
  ],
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

/* ── Fantasy ─────────────────────────────────────────────────────────────── */

/**
 * LaLiga Fantasy no recuerda casi nada: sirve el estado de hoy y poco más. El
 * valor del módulo está justo en lo que su API olvida — el precio de ayer, la
 * cláusula de anteayer, el saldo tras cada operación. Por eso estas tablas son
 * un archivo histórico y no una caché: lo que no se capture el día que pasa, se
 * pierde para siempre.
 *
 * Los ids del API llegan como cadenas (`"68"`, `"28000148"`) y se guardan tal
 * cual. Convertirlos a entero no aporta nada y sí arriesga colisiones el día que
 * introduzcan un id no numérico.
 */

export const fantasyManagers = sqliteTable("fantasy_managers", {
  /** Id del equipo en la liga. Es la clave con la que viaja todo lo demás. */
  teamId: text("team_id").primaryKey(),
  managerId: text("manager_id"),
  managerName: text("manager_name").notNull(),
  teamName: text("team_name"),
  /**
   * Presupuesto de partida, en euros. Va aquí y por id, no en un fichero
   * indexado por nombre: biwenger-tracker lo tenía por nombre de equipo y un
   * renombrado le corrompía en silencio toda la contabilidad de ese mánager.
   */
  initialBudget: integer("initial_budget").notNull().default(100_000_000),
  /** El equipo de Ramon, para poder destacarlo sin comparar nombres. */
  isMe: integer("is_me", { mode: "boolean" }).notNull().default(false),
  updatedAt: integer("updated_at").notNull().default(now),
});

/**
 * El libro mayor de la liga: el feed de actividad, normalizado. De aquí sale
 * por reproducción cronológica el dinero de cada participante, que es la
 * prioridad número uno del módulo.
 */
export const fantasyActivity = sqliteTable(
  "fantasy_activity",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /**
     * Clave natural del evento. El feed devuelve items que pueden contener
     * varias operaciones, así que se compone como `{idDelItem}:{índice}` — el
     * mismo truco que usaba biwenger-tracker. Hace la ingesta idempotente:
     * recapturar la misma página no duplica ni una fila.
     */
    eventKey: text("event_key").notNull().unique(),
    /** Epoch en segundos: aquí importa el instante, no el día. */
    at: integer("at").notNull(),
    /** Tipo tal cual lo manda el API: 1 compró, 6 premio, 31 fichó, 32 clausuló, 33 vendió. */
    activityTypeId: integer("activity_type_id").notNull(),
    /** Quién suelta al jugador. Nulo cuando la contraparte es el mercado. */
    fromTeamId: text("from_team_id"),
    /** Quién lo recibe. Nulo cuando se vende al mercado. */
    toTeamId: text("to_team_id"),
    playerId: text("player_id"),
    /** Importe en euros, siempre positivo: el signo lo pone el tipo de evento. */
    amount: integer("amount"),
    /**
     * El item original íntegro. La 26/27 estrena tipos de actividad y sin esto
     * un tipo mal mapeado obligaría a recapturar un histórico que ya no existe;
     * con esto se corrige el mapeo y se recalcula sobre lo guardado.
     */
    raw: text("raw").notNull(),
    createdAt: integer("created_at").notNull().default(now),
  },
  (t) => [
    index("fantasy_activity_at").on(t.at),
    index("fantasy_activity_type").on(t.activityTypeId),
  ],
);

/** Espejo del catálogo público de jugadores. Cambia poco; se refresca a diario. */
export const fantasyPlayers = sqliteTable("fantasy_players", {
  playerId: text("player_id").primaryKey(),
  nickname: text("nickname").notNull(),
  /** 1 portero, 2 defensa, 3 centrocampista, 4 delantero, 5 entrenador. */
  positionId: integer("position_id").notNull(),
  /** Equipo de LaLiga, no el de la liga privada. */
  teamId: text("team_id"),
  image: text("image"),
  /** `ok`, `injured`, `doubtful`, `suspended`… tal cual lo manda el API. */
  playerStatus: text("player_status"),
  lastSeasonPoints: integer("last_season_points"),
  updatedAt: integer("updated_at").notNull().default(now),
});

/**
 * Serie diaria de precios. El API la sirve completa por jugador, así que la
 * primera captura siembra el histórico entero y a partir de ahí solo se añade
 * el día nuevo. `bids` es el número de pujas: mide el interés real del mercado,
 * que es una señal que Biwenger nunca dio.
 */
export const fantasyPrices = sqliteTable(
  "fantasy_prices",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    playerId: text("player_id").notNull(),
    /** `YYYY-MM-DD`: un precio pertenece a un día, no a un instante. */
    date: text("date").notNull(),
    marketValue: integer("market_value").notNull(),
    bids: integer("bids"),
  },
  (t) => [
    uniqueIndex("fantasy_prices_player_date").on(t.playerId, t.date),
    index("fantasy_prices_date").on(t.date),
  ],
);

/**
 * Foto diaria de quién tiene a quién, con su cláusula y su bloqueo. El API no
 * expone las cláusulas como recurso propio: se obtienen recorriendo la
 * plantilla de cada equipo de la liga. De aquí salen los clausulazos y la
 * evolución del valor de cada plantilla.
 */
export const fantasySquads = sqliteTable(
  "fantasy_squads",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** `YYYY-MM-DD`. */
    date: text("date").notNull(),
    playerId: text("player_id").notNull(),
    /** Dueño del jugador ese día. */
    teamId: text("team_id").notNull(),
    buyoutClause: integer("buyout_clause"),
    /** Epoch en segundos en que la cláusula deja de estar blindada. */
    buyoutClauseLockedUntil: integer("buyout_clause_locked_until"),
    /**
     * El precio del jugador **en la misma lectura** que la cláusula.
     *
     * No es un duplicado de `fantasy_prices`: aquella tabla guarda el valor
     * cerrado del día y esta el que el juego servía en el instante de la foto.
     * Difieren en torno a un 0,5 %, y esa diferencia bastaba para que la
     * cláusula pareciera medio millón por encima del precio y se contabilizara
     * como un refuerzo pagado. Comparar dos números leídos a la vez es lo único
     * que hace exacta la clasificación.
     */
    priceAtCapture: integer("price_at_capture"),
  },
  (t) => [
    uniqueIndex("fantasy_squads_date_player").on(t.date, t.playerId),
    index("fantasy_squads_team").on(t.date, t.teamId),
  ],
);

/** El mercado de cada día: quién está en venta, a cuánto y hasta cuándo. */
export const fantasyMarket = sqliteTable(
  "fantasy_market",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** `YYYY-MM-DD`. */
    date: text("date").notNull(),
    playerId: text("player_id").notNull(),
    salePrice: integer("sale_price"),
    /** Nulo cuando lo vende el propio mercado y no un mánager. */
    sellerTeamId: text("seller_team_id"),
    /** Epoch en segundos del cierre de la puja. */
    expiresAt: integer("expires_at"),
    /**
     * Pujas recibidas ese día. Es el único indicador de demanda que da el
     * juego, y es efímero: al cerrar el mercado la puja desaparece y no queda
     * rastro. Guardarlo permite ver, con el tiempo, que un precio sube porque
     * hay gente peleándose por el jugador y no por azar.
     */
    bids: integer("bids"),
  },
  (t) => [uniqueIndex("fantasy_market_date_player").on(t.date, t.playerId)],
);

/**
 * Foto diaria del saldo y del patrimonio de cada participante.
 *
 * El saldo se reconstruye reproduciendo el libro mayor entero, y eso está bien
 * mientras el libro mayor sea correcto. Si un día se descubre que un tipo de
 * evento estaba mal interpretado, sin esta tabla habría que recalcular la
 * temporada completa a ciegas y sin saber en qué momento se torció.
 *
 * De aquí sale además la gráfica de patrimonio de la tarjeta de mánager, y eso
 * impone una regla dura sobre quién escribe: **`cash` y `team_value` tienen que
 * venir de la misma pasada.** La caja cambia por la tarde y la plantilla solo se
 * recorre en la pasada completa; una fila con la caja de después de vender y el
 * valor de plantilla de antes dibuja una caída de decenas de millones que nunca
 * ocurrió. Por eso solo escribe aquí la pasada completa, nunca la ligera, y
 * `rebuildBalances` puede rehacer cualquier día pasado desde las fotos.
 */
export const fantasyBalances = sqliteTable(
  "fantasy_balances",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** `YYYY-MM-DD`. */
    date: text("date").notNull(),
    teamId: text("team_id").notNull(),
    /** Caja reconstruida ese día. */
    cash: integer("cash").notNull(),
    teamValue: integer("team_value").notNull(),
    netWorth: integer("net_worth").notNull(),
    spent: integer("spent").notNull(),
    earned: integer("earned").notNull(),
    operations: integer("operations").notNull(),
    /**
     * Saldo **real** leído de la API. Solo se conoce el del equipo propio: el
     * de un rival responde 403. Es el único ancla contra el que verificar que
     * la reconstrucción no se ha desviado.
     *
     * Cuidado al restarlo de `cash`: solo miden el mismo instante en las filas
     * que escribió una pasada viva. En una fila rehecha por `rebuildBalances`,
     * `cash` es el saldo con el que amaneció el día y este de aquí es el que se
     * leyó cuando se capturó, que puede ser de por la tarde.
     */
    realCash: integer("real_cash"),
    createdAt: integer("created_at").notNull().default(now),
  },
  (t) => [uniqueIndex("fantasy_balances_date_team").on(t.date, t.teamId)],
);

/**
 * Refuerzos de cláusula pagados a mano.
 *
 * El juego **no publica** esto: no hay evento en el feed de actividad, así que
 * la única forma de saberlo es comparar las fotos diarias de plantilla. Y hay
 * que distinguirlo de la subida automática, porque esa no cuesta nada —
 * confundirlas restaría a los rivales millones que nunca pagaron.
 *
 * La ley del juego, deducida de las capturas: la cláusula es
 * `máx(precio del jugador, un suelo fijado al adquirirlo)`. Todo lo que exceda
 * ese máximo lo ha pagado el dueño, a razón de un euro por cada dos de subida.
 */
export const fantasyClauseRaises = sqliteTable(
  "fantasy_clause_raises",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Día de la foto en que se detectó. `YYYY-MM-DD`. */
    date: text("date").notNull(),
    playerId: text("player_id").notNull(),
    teamId: text("team_id").notNull(),
    clauseBefore: integer("clause_before").notNull(),
    clauseAfter: integer("clause_after").notNull(),
    /** Precio del jugador ese día: es la base que descarta la subida gratuita. */
    priceAfter: integer("price_after").notNull(),
    /** La parte de la subida que no se explica sola. */
    manualRise: integer("manual_rise").notNull(),
    /** Lo que le costó: la mitad de `manualRise`. */
    cost: integer("cost").notNull(),
  },
  (t) => [
    uniqueIndex("fantasy_clause_raises_date_player").on(t.date, t.playerId),
    index("fantasy_clause_raises_team").on(t.teamId),
  ],
);

/**
 * Puntos de cada jugador en cada jornada.
 *
 * El catálogo solo trae el acumulado y los puntos de la temporada pasada — que
 * además faltan para casi doscientos jugadores, entre ellos los más caros. Sin
 * esta tabla no hay forma de medir la forma reciente ni de calcular puntos por
 * millón con datos de esta temporada.
 *
 * Se captura por jornada y es idempotente: recapturar una jornada ya cerrada
 * reescribe los mismos valores.
 */
export const fantasyPoints = sqliteTable(
  "fantasy_points",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    playerId: text("player_id").notNull(),
    week: integer("week").notNull(),
    points: integer("points").notNull().default(0),
    /** Equipo de LaLiga con el que jugó, por si cambia a mitad de temporada. */
    teamId: text("team_id"),
  },
  (t) => [
    uniqueIndex("fantasy_points_player_week").on(t.playerId, t.week),
    index("fantasy_points_week").on(t.week),
  ],
);

/** Clasificación por jornada: puntos, posición y valor de plantilla. */
export const fantasyStandings = sqliteTable(
  "fantasy_standings",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    week: integer("week").notNull(),
    teamId: text("team_id").notNull(),
    position: integer("position"),
    points: integer("points"),
    teamValue: integer("team_value"),
  },
  (t) => [uniqueIndex("fantasy_standings_week_team").on(t.week, t.teamId)],
);

/* ── Viajes ──────────────────────────────────────────────────────────────── */

/** Qué es cada cosa de un viaje. Decide el icono, el tono y dónde se agrupa. */
export const TRIP_KINDS = [
  "transporte",
  "alojamiento",
  "playa",
  "restaurante",
  "plan",
  "sitio",
  "nota",
] as const;

export const trips = sqliteTable("trips", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  destination: text("destination"),
  /** `YYYY-MM-DD`. Un viaje pertenece a unos días, no a unos instantes. */
  startDate: text("start_date"),
  endDate: text("end_date"),
  notes: text("notes"),
  banner: text("banner"),
  createdAt: integer("created_at").notNull().default(now),
});

/**
 * Todo lo de un viaje en una sola tabla: las playas que quieres ver y el ferry
 * de las nueve y media.
 *
 * **La idea y el plan son la misma fila.** Un item sin `date` es una idea —una
 * cala, un restaurante, algo que hacer— y ponerle fecha es programarlo. Separar
 * «ideas» de «agenda» en dos tablas obligaría a copiar filas de una a otra al
 * decidirse, que es justo el momento en el que se pierden los datos y donde
 * aparecen los duplicados.
 *
 * `startsAt` es `HH:MM` y no un epoch: un vuelo sale a las 07:15 hora local del
 * sitio, y guardarlo como instante obliga a pelearse con el huso cada vez que se
 * pinta la hora que pone el billete.
 */
export const tripItems = sqliteTable(
  "trip_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    tripId: integer("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: TRIP_KINDS }).notNull().default("plan"),
    title: text("title").notNull(),
    /** La zona: «Ses Illetes», «Sant Ferran». Agrupa y evita cruzar la isla dos veces. */
    area: text("area"),
    notes: text("notes"),
    /** Enlace a un mapa o a la web. */
    link: text("link"),
    /**
     * Dónde cae en el mapa de la isla. Nulas mientras no se sepa: un sitio sin
     * coordenadas sigue siendo un plan válido, simplemente no se dibuja.
     */
    lat: real("lat"),
    lon: real("lon"),
    /** `YYYY-MM-DD`. Nulo mientras sea solo una idea. */
    date: text("date"),
    /** `HH:MM` en hora local del destino. */
    startsAt: text("starts_at"),
    endsAt: text("ends_at"),
    /** Si ya está reservado y pagado, con su localizador. */
    booked: integer("booked", { mode: "boolean" }).notNull().default(false),
    reference: text("reference"),
    price: real("price"),
    done: integer("done", { mode: "boolean" }).notNull().default(false),
    position: integer("position").notNull().default(0),
    createdAt: integer("created_at").notNull().default(now),
    updatedAt: integer("updated_at"),
  },
  (t) => [
    index("trip_items_trip").on(t.tripId),
    index("trip_items_day").on(t.tripId, t.date),
  ],
);

/**
 * Lo que ya se ha hecho en un viaje con guía cerrada (Zúrich).
 *
 * La guía es contenido del repo, no filas: aquí solo se guarda qué casillas
 * están marcadas, por la clave que les da el contenido (`lindt`,
 * `res-thermal`…). Clave natural `(tripId, key)`, así que marcar dos veces no
 * duplica; desmarcar borra la fila.
 */
export const tripChecks = sqliteTable(
  "trip_checks",
  {
    tripId: integer("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    at: integer("at").notNull().default(now),
  },
  (t) => [primaryKey({ columns: [t.tripId, t.key] })],
);

/* ── Colecciones ─────────────────────────────────────────────────────────── */

/**
 * Un álbum de cromos. La tabla existe en plural desde el principio porque la
 * siguiente colección no puede obligar a rediseñar la pantalla.
 */
export const collections = sqliteTable("collections", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  publisher: text("publisher"),
  /** `2026-27`. */
  season: text("season"),
  /** Ruta pública de la imagen de cabecera, si la colección tiene. */
  banner: text("banner"),
  createdAt: integer("created_at").notNull().default(now),
});

/**
 * El catálogo de cromos, sembrado desde el PDF oficial.
 *
 * `code` es texto y no un entero porque el álbum tiene `18A`, `13BIS`, `UF12` y
 * `K7`. Y la identidad es **(colección, sección, código)**, no el código solo:
 * cada equipo numera del 1 al 20, así que el 7 del Alavés y el 7 del Betis son
 * cromos distintos.
 *
 * `name` es nulo a propósito en los siete cromos que el álbum publica en blanco.
 */
export const collectionItems = sqliteTable(
  "collection_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    collectionId: integer("collection_id")
      .notNull()
      .references(() => collections.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    /** `base`, `2a`… La edición en la que apareció el cromo. */
    edition: text("edition").notNull().default("base"),
    /** El equipo o la sección especial: es lo que agrupa y filtra la pantalla. */
    section: text("section").notNull(),
    sectionKind: text("section_kind", { enum: ["equipo", "especial"] })
      .notNull()
      .default("equipo"),
    name: text("name"),
    role: text("role"),
    /** El orden del PDF, que es el del álbum. */
    position: integer("position").notNull().default(0),
  },
  (t) => [
    uniqueIndex("collection_items_key").on(t.collectionId, t.section, t.code),
    index("collection_items_section").on(t.collectionId, t.section),
  ],
);

/**
 * Los cromos que ya están pegados.
 *
 * Tabla aparte y no una columna en el catálogo, y esto es lo importante: quedan
 * al menos dos ediciones por salir, y volver a sembrar el catálogo **no puede
 * borrar el progreso**. La fila existe o no existe; no hay contador de repes
 * porque la decisión fue una casilla, no un montón.
 */
export const collectionOwned = sqliteTable("collection_owned", {
  itemId: integer("item_id")
    .primaryKey()
    .references(() => collectionItems.id, { onDelete: "cascade" }),
  at: integer("at").notNull().default(now),
});

/**
 * Una fila por tipo de captura con su último resultado. Existe para poder
 * decir la verdad en pantalla — "capturado hace 12 minutos" — en vez de dar a
 * entender que el dato es de este segundo.
 */
/**
 * Jugadores rivales marcados para no perderlos de vista.
 *
 * Es la única tabla del módulo que guarda una **intención** y no una captura:
 * todo lo demás es lo que el juego dijo un día, esto es a quién quieres. Por eso
 * no lleva fecha, no se recalcula y ninguna pasada la toca.
 *
 * La marca sobrevive a que el jugador cambie de dueño. Si acaba siendo tuyo deja
 * de salir en favoritos y aparece en «Tu riesgo», que es donde importa entonces;
 * y si lo sueltas, vuelve a la lista sin haber tenido que marcarlo otra vez.
 *
 * Sin columna de usuario: la app tiene un dueño y no va a tener dos.
 */
export const fantasyFavorites = sqliteTable("fantasy_favorites", {
  playerId: text("player_id").primaryKey(),
  createdAt: integer("created_at").notNull().default(now),
});

export const fantasySync = sqliteTable("fantasy_sync", {
  /** `activity`, `prices`, `squads`, `market`, `standings`, `players`. */
  kind: text("kind").primaryKey(),
  syncedAt: integer("synced_at").notNull().default(now),
  ok: integer("ok", { mode: "boolean" }).notNull().default(true),
  /** Motivo del puente cuando falla, o un resumen corto cuando va bien. */
  detail: text("detail"),
  /** Filas nuevas o actualizadas en la última pasada. */
  rows: integer("rows").notNull().default(0),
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
