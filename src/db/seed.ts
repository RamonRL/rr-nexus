/**
 * Datos iniciales.
 *
 *   pnpm db:seed            # solo si la base está vacía
 *   pnpm db:seed -- --force # borra y vuelve a sembrar
 *
 * El objetivo no es "meter filas": es que el panel nazca con vida. Una racha a
 * cero y un feed vacío hacen imposible juzgar si el diseño funciona, así que se
 * siembran unas semanas de historia con patrones creíbles — hábitos que se
 * cumplen casi siempre, otros que flojean los fines de semana, y un peso con
 * tendencia suave a la baja.
 *
 * El azar es determinista (un LCG con semilla fija): sembrar dos veces da
 * exactamente lo mismo, así que lo que se ve en pantalla es reproducible.
 */
import { addDays, type IsoDate } from "../lib/metrics";
import { EXERCISE_CATALOG, ROUTINE_CATALOG } from "./catalog";
import { db } from "./index";
import {
  activityLog,
  bodyMetrics,
  exercises,
  goals,
  habitEntries,
  habits,
  journalEntries,
  routineExercises,
  routines,
  workouts,
  workoutSets,
} from "./schema";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Sin .env.local se usa el fichero por defecto de ./data/.
}

const force = process.argv.includes("--force");

/** Congelado a propósito para que el seed sea reproducible. */
const TODAY: IsoDate = isoToday();

function isoToday(): IsoDate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** LCG de toda la vida: reproducible y suficiente para sembrar. */
function makeRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** 0 = lunes … 6 = domingo. */
function dayOfWeek(date: IsoDate): number {
  const [y, m, d] = date.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

const HABITS = [
  {
    slug: "entrenar",
    name: "Entrenar",
    icon: "Dumbbell",
    targetPerWeek: 4,
    /** Probabilidad de cumplirlo, por día de la semana (lun→dom). */
    odds: [0.9, 0.35, 0.9, 0.4, 0.9, 0.7, 0.15],
  },
  {
    slug: "leer",
    name: "Leer 20 minutos",
    icon: "BookOpen",
    targetPerWeek: 7,
    odds: [0.85, 0.85, 0.8, 0.85, 0.7, 0.6, 0.75],
  },
  {
    slug: "sin-azucar",
    name: "Sin azúcar añadido",
    icon: "Salad",
    targetPerWeek: 6,
    odds: [0.95, 0.95, 0.9, 0.9, 0.6, 0.35, 0.5],
  },
  {
    slug: "agua",
    name: "2 litros de agua",
    icon: "Droplet",
    targetPerWeek: 7,
    odds: [0.9, 0.9, 0.9, 0.9, 0.85, 0.8, 0.8],
  },
  {
    slug: "dormir-7h",
    name: "Dormir 7 horas",
    icon: "MoonStar",
    targetPerWeek: 7,
    odds: [0.7, 0.7, 0.65, 0.7, 0.45, 0.75, 0.85],
  },
  {
    slug: "estudiar",
    name: "Estudiar 30 minutos",
    icon: "GraduationCap",
    targetPerWeek: 5,
    odds: [0.8, 0.8, 0.75, 0.8, 0.5, 0.3, 0.4],
  },
];

/** Ventana de historia sembrada: ocho semanas es lo que pinta el heatmap. */
const WINDOW_DAYS = 56;

async function main() {
  const existing = await db.select({ id: habits.id }).from(habits).limit(1);

  if (existing.length > 0 && !force) {
    console.log(
      "La base ya tiene hábitos. No se toca nada.\n" +
        "Si quieres reemplazar los datos: pnpm db:seed -- --force",
    );
    return;
  }

  if (existing.length > 0) {
    console.log("--force: borrando los datos anteriores…");
    // Orden importa: primero las tablas hijas.
    await db.delete(workoutSets);
    await db.delete(workouts);
    await db.delete(routineExercises);
    await db.delete(routines);
    await db.delete(exercises);
    await db.delete(habitEntries);
    await db.delete(habits);
    await db.delete(bodyMetrics);
    await db.delete(journalEntries);
    await db.delete(goals);
    await db.delete(activityLog);
  }

  /* ── Hábitos y su historia ─────────────────────────────────────────────── */
  const inserted = await db
    .insert(habits)
    .values(
      HABITS.map((h, i) => ({
        slug: h.slug,
        name: h.name,
        icon: h.icon,
        targetPerWeek: h.targetPerWeek,
        sortOrder: i,
      })),
    )
    .returning({ id: habits.id, slug: habits.slug });

  const idBySlug = new Map(inserted.map((r) => [r.slug, r.id]));
  const entries: { habitId: number; date: IsoDate; done: boolean }[] = [];

  for (const habit of HABITS) {
    const habitId = idBySlug.get(habit.slug);
    if (habitId === undefined) continue;
    // Una semilla por hábito: cada uno tiene su propio patrón estable.
    const rand = makeRandom(habit.slug.length * 7919 + habit.targetPerWeek * 104729);

    for (let back = WINDOW_DAYS - 1; back >= 0; back -= 1) {
      const date = addDays(TODAY, -back);
      // Hoy se deja sin marcar: así se ve la interacción real al abrir la app,
      // y de paso se comprueba que la racha aguanta un hoy pendiente.
      if (date === TODAY) continue;
      if (rand() < habit.odds[dayOfWeek(date)]) {
        entries.push({ habitId, date, done: true });
      }
    }
  }

  // Se insertan por lotes: un INSERT con 300 filas y muchos parámetros puede
  // pasarse del límite de variables de SQLite.
  for (let i = 0; i < entries.length; i += 100) {
    await db.insert(habitEntries).values(entries.slice(i, i + 100));
  }

  /* ── Salud: peso con tendencia suave a la baja ─────────────────────────── */
  const randWeight = makeRandom(20260729);
  const weights: {
    date: IsoDate;
    weightKg: number;
    sleepHours: number;
    restingHr: number;
  }[] = [];

  for (let back = WINDOW_DAYS - 1; back >= 0; back -= 1) {
    const date = addDays(TODAY, -back);
    // Se pesa unos cuatro días por semana, no todos: es lo realista.
    if (randWeight() > 0.6) continue;
    const progress = (WINDOW_DAYS - back) / WINDOW_DAYS;
    weights.push({
      date,
      // De ~84,2 kg a ~81,8 kg, con el ruido normal de una balanza.
      weightKg: Number((84.2 - progress * 2.4 + (randWeight() - 0.5) * 0.6).toFixed(1)),
      sleepHours: Number((6.4 + randWeight() * 1.8).toFixed(1)),
      restingHr: Math.round(54 + randWeight() * 8),
    });
  }
  for (let i = 0; i < weights.length; i += 100) {
    await db.insert(bodyMetrics).values(weights.slice(i, i + 100));
  }

  /* ── Gimnasio: catálogo, rutinas y diez semanas de historial ───────────── */

  // El catálogo de ejercicios. Es la base del módulo, no datos de ejemplo.
  const insertedExercises = await db
    .insert(exercises)
    .values(
      EXERCISE_CATALOG.map((e) => ({
        slug: e.slug,
        name: e.name,
        muscleGroup: e.muscleGroup,
        pattern: e.pattern,
        equipment: e.equipment,
        isBodyweight: e.isBodyweight ?? false,
        defaultRestSec: e.restSec,
      })),
    )
    .returning({ id: exercises.id, slug: exercises.slug, name: exercises.name });

  const exerciseBySlug = new Map(insertedExercises.map((e) => [e.slug, e]));

  // Las rutinas de partida, con sus ejercicios en orden.
  for (const [i, routine] of ROUTINE_CATALOG.entries()) {
    const [row] = await db
      .insert(routines)
      .values({
        slug: routine.slug,
        name: routine.name,
        notes: routine.notes,
        sortOrder: i,
      })
      .returning({ id: routines.id });

    await db.insert(routineExercises).values(
      routine.exercises.map((re, position) => {
        const exercise = exerciseBySlug.get(re.slug);
        if (!exercise) throw new Error(`La rutina ${routine.slug} cita un ejercicio inexistente: ${re.slug}`);
        return {
          routineId: row.id,
          exerciseId: exercise.id,
          position,
          targetSets: re.sets,
          targetRepsMin: re.repsMin,
          targetRepsMax: re.repsMax,
        };
      }),
    );
  }

  /**
   * Generador de historial de demostración. **Desactivado.**
   *
   * Sembró diez semanas de sesiones con sobrecarga progresiva, y sirvió para
   * diseñar el calendario, la progresión y los récords sin verlos a cero. En
   * cuanto se empezó a registrar de verdad, esos datos dejaron de ayudar y
   * pasaron a mentir: el récord de press banca salía a 71,25 kg inventados
   * cuando el real eran 60.
   *
   * Se queda a cero, no borrado, porque volver a llenar una base vacía para
   * probar una pantalla nueva es exactamente para lo que sirve. Súbelo y
   * reaparece; déjalo a cero y el módulo arranca solo con lo real.
   *
   * El catálogo y las rutinas sí se siembran siempre: no son datos de ejemplo,
   * son la base de conocimiento del módulo.
   */
  const HISTORY_WEEKS = 0;

  /** Peso inicial y salto semanal por ejercicio. Los que no están son corporales. */
  const LOAD_PROGRESSION: Record<string, { start: number; perWeek: number }> = {
    "press-banca": { start: 62.5, perWeek: 1.1 },
    "press-militar": { start: 37.5, perWeek: 0.6 },
    "press-inclinado-mancuernas": { start: 24, perWeek: 0.5 },
    "elevaciones-laterales": { start: 10, perWeek: 0.2 },
    "extension-polea-cuerda": { start: 22.5, perWeek: 0.5 },
    "peso-muerto": { start: 105, perWeek: 1.6 },
    "remo-barra": { start: 55, perWeek: 0.9 },
    "remo-polea-baja": { start: 50, perWeek: 0.8 },
    "face-pull": { start: 20, perWeek: 0.4 },
    "curl-barra": { start: 27.5, perWeek: 0.4 },
    "curl-martillo": { start: 12, perWeek: 0.25 },
    sentadilla: { start: 85, perWeek: 1.4 },
    "peso-muerto-rumano": { start: 70, perWeek: 1.0 },
    prensa: { start: 140, perWeek: 2.5 },
    "curl-femoral-tumbado": { start: 40, perWeek: 0.7 },
    "gemelos-de-pie": { start: 60, perWeek: 1.2 },
  };

  /** Redondeo a incrementos de 1,25 kg: es lo que hay en un gimnasio real. */
  const toPlate = (kg: number) => Math.round(kg / 1.25) * 1.25;

  const randGym = makeRandom(31337);
  const rotation = ["torso-a", "pierna-futbol", "torso-b"] as const;
  // Lunes, martes, jueves, viernes. 0 = lunes.
  const trainingDays = [0, 1, 3, 4];

  let rotationIndex = 0;
  let sessionCount = 0;
  let totalSets = 0;

  for (let week = HISTORY_WEEKS - 1; week >= 0; week -= 1) {
    // Una semana de descarga a propósito, para que la racha tenga un bache real.
    const isDeload = week === 4;
    const daysThisWeek = isDeload ? [0, 3] : trainingDays;

    for (const dayOfWeek of daysThisWeek) {
      const date = addDays(TODAY, -(week * 7) + dayOfWeek - 6);
      // Nada en el futuro, y hoy se deja libre para poder estrenar una sesión.
      if (date >= TODAY) continue;

      const routineSlug = rotation[rotationIndex % rotation.length];
      rotationIndex += 1;
      const routine = ROUTINE_CATALOG.find((r) => r.slug === routineSlug);
      if (!routine) continue;

      const weeksIn = HISTORY_WEEKS - 1 - week;
      // Sesión entre las 18:30 y las 19:15, de 55 a 75 minutos.
      const startedAt =
        Math.floor(new Date(`${date}T18:30:00Z`).getTime() / 1000) +
        Math.round(randGym() * 45 * 60);
      const durationMin = Math.round(55 + randGym() * 20);

      const [row] = await db
        .insert(workouts)
        .values({
          clientId: `seed-${date}-${routineSlug}`,
          date,
          routineSlug,
          name: routine.name,
          status: "terminada",
          startedAt,
          finishedAt: startedAt + durationMin * 60,
          durationMin,
          notes: isDeload ? "Semana de descarga." : null,
        })
        .returning({ id: workouts.id });

      const rows: (typeof workoutSets.$inferInsert)[] = [];
      let setIndex = 1;
      let clock = startedAt;

      for (const re of routine.exercises) {
        const exercise = exerciseBySlug.get(re.slug);
        if (!exercise) continue;

        const progression = LOAD_PROGRESSION[re.slug];
        const catalogEntry = EXERCISE_CATALOG.find((e) => e.slug === re.slug);
        const isBodyweight = catalogEntry?.isBodyweight ?? false;

        const working = progression
          ? toPlate(
              (progression.start + progression.perWeek * weeksIn) *
                (isDeload ? 0.85 : 1),
            )
          : 0;

        // Calentamiento solo en los pesados: dos series al 50% y al 75%.
        const isHeavy = (progression?.start ?? 0) >= 60;
        if (isHeavy && !isBodyweight) {
          for (const ratio of [0.5, 0.75]) {
            clock += 60;
            rows.push({
              workoutId: row.id,
              clientId: `seed-${date}-${re.slug}-w${ratio}`,
              exerciseId: exercise.id,
              exercise: exercise.name,
              setIndex: setIndex++,
              kind: "calentamiento",
              reps: ratio === 0.5 ? 8 : 5,
              weightKg: toPlate(working * ratio),
              restSec: 60,
              completedAt: clock,
            });
          }
        }

        for (let s = 0; s < re.sets; s += 1) {
          // Las últimas series caen alguna repetición: es lo que pasa de verdad.
          const fatigue = s >= re.sets - 1 && randGym() > 0.45 ? 1 : 0;
          const reps = Math.max(
            re.repsMin,
            re.repsMax - fatigue - (randGym() > 0.7 ? 1 : 0),
          );
          const rest = re.slug === "peso-muerto" || re.slug === "sentadilla" ? 210 : 120;
          clock += rest + 45;
          rows.push({
            workoutId: row.id,
            clientId: `seed-${date}-${re.slug}-${s}`,
            exerciseId: exercise.id,
            exercise: exercise.name,
            setIndex: setIndex++,
            kind: "efectiva",
            reps,
            weightKg: isBodyweight ? 0 : working,
            // El tiempo bajo carga solo en algunas: es opcional serie a serie.
            loadSeconds: randGym() > 0.6 ? Math.round(reps * 3.2 + randGym() * 6) : null,
            restSec: rest,
            completedAt: clock,
          });
        }
      }

      for (let i = 0; i < rows.length; i += 100) {
        await db.insert(workoutSets).values(rows.slice(i, i + 100));
      }
      sessionCount += 1;
      totalSets += rows.length;
    }
  }

  /* ── Mente ─────────────────────────────────────────────────────────────── */
  await db.insert(journalEntries).values([
    {
      date: addDays(TODAY, -1),
      kind: "decision",
      title: "Todos los módulos nuevos van dentro de Nexus",
      body: "Una app por dominio significaba un login, una base de datos y un despliegue por dominio. No merece la pena: rr-finance y rr-academy se quedan fuera porque ya existen y funcionan, pero de aquí en adelante todo se construye dentro.",
    },
    {
      date: addDays(TODAY, -6),
      kind: "aprendizaje",
      title: "La fecha del servidor no es la fecha de mi día",
      body: "toISOString() da UTC. Entre medianoche y las dos de la mañana en verano marcaba el hábito en el día anterior y rompía la racha. Todas las fechas de calendario pasan por today(), que va en Europe/Madrid.",
    },
  ]);

  await db.insert(goals).values([
    {
      title: "Bajar a 80 kg",
      period: "2026-Q3",
      module: "/salud",
      metric: "peso (kg)",
      target: 80,
      current: 81.8,
    },
    {
      title: "Cuatro entrenamientos por semana",
      period: "2026-Q3",
      module: "/gimnasio",
      metric: "sesiones/semana",
      target: 4,
      current: 3,
    },
    {
      title: "Terminar la ruta de datos de rr-academy",
      period: "2026-Q3",
      module: "/formacion",
      metric: "cursos completados",
      target: 3,
      current: 1,
    },
  ]);

  /* ── Feed ──────────────────────────────────────────────────────────────── */
  const hour = 3600;
  const nowSec = Math.floor(Date.now() / 1000);
  await db.insert(activityLog).values([
    { at: nowSec - hour * 3, module: "/habitos", kind: "marcado", summary: "Leer 20 minutos, cumplido" },
    { at: nowSec - hour * 5, module: "/salud", kind: "medida", summary: `Peso registrado: ${weights.at(-1)?.weightKg ?? 82} kg` },
    { at: nowSec - hour * 28, module: "/gimnasio", kind: "sesion", summary: "Sesión de empuje, 62 minutos" },
    { at: nowSec - hour * 30, module: "/diario", kind: "decision", summary: "Todos los módulos nuevos van dentro de Nexus" },
    { at: nowSec - hour * 52, module: "/gimnasio", kind: "sesion", summary: "Sesión de tracción, 58 minutos" },
    { at: nowSec - hour * 74, module: "/objetivos", kind: "meta", summary: "Nueva meta del trimestre: bajar a 80 kg" },
  ]);

  console.log(
    [
      "",
      `  hábitos           ${HABITS.length}`,
      `  marcas            ${entries.length} (${WINDOW_DAYS} días de historia)`,
      `  pesajes           ${weights.length}`,
      `  ejercicios        ${EXERCISE_CATALOG.length}`,
      `  rutinas           ${ROUTINE_CATALOG.length}`,
      `  entrenamientos    ${sessionCount} (${HISTORY_WEEKS} semanas)`,
      `  series            ${totalSets}`,
      `  entradas diario   2`,
      `  metas             3`,
      `  actividad         6`,
      "",
      "[OK] Base sembrada. Hoy queda libre: sin hábitos marcados y sin sesión.",
    ].join("\n"),
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
