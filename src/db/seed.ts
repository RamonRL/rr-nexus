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
import { db } from "./index";
import {
  activityLog,
  bodyMetrics,
  goals,
  habitEntries,
  habits,
  journalEntries,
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

  /* ── Gimnasio: dos sesiones recientes con sus series ───────────────────── */
  const sessions = [
    {
      date: addDays(TODAY, -2),
      name: "Empuje",
      routineSlug: "empuje-traccion",
      durationMin: 62,
      sets: [
        { exercise: "Press banca", reps: 8, weightKg: 72.5, rpe: 8 },
        { exercise: "Press banca", reps: 8, weightKg: 72.5, rpe: 8.5 },
        { exercise: "Press banca", reps: 7, weightKg: 72.5, rpe: 9.5 },
        { exercise: "Press militar", reps: 10, weightKg: 42.5, rpe: 8 },
        { exercise: "Fondos", reps: 12, weightKg: 0, rpe: 7.5 },
      ],
    },
    {
      date: addDays(TODAY, -4),
      name: "Tracción",
      routineSlug: "empuje-traccion",
      durationMin: 58,
      sets: [
        { exercise: "Peso muerto", reps: 5, weightKg: 120, rpe: 8.5 },
        { exercise: "Peso muerto", reps: 5, weightKg: 120, rpe: 9 },
        { exercise: "Dominadas", reps: 9, weightKg: 0, rpe: 8 },
        { exercise: "Remo con barra", reps: 10, weightKg: 60, rpe: 8 },
      ],
    },
  ];

  for (const session of sessions) {
    const [row] = await db
      .insert(workouts)
      .values({
        date: session.date,
        name: session.name,
        routineSlug: session.routineSlug,
        durationMin: session.durationMin,
      })
      .returning({ id: workouts.id });

    await db.insert(workoutSets).values(
      session.sets.map((s, i) => ({
        workoutId: row.id,
        exercise: s.exercise,
        setIndex: i + 1,
        reps: s.reps,
        weightKg: s.weightKg,
        rpe: s.rpe,
      })),
    );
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
      `  entrenamientos    ${sessions.length}`,
      `  entradas diario   2`,
      `  metas             3`,
      `  actividad         6`,
      "",
      "[OK] Base sembrada. Hoy queda sin marcar a propósito.",
    ].join("\n"),
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
