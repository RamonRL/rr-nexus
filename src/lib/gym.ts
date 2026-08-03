import { addDays, type IsoDate, weekStart } from "./metrics";

/**
 * Lógica pura del módulo de gimnasio.
 *
 * Igual que `metrics.ts`: sin efectos, sin base de datos y sin leer el reloj —
 * el "hoy" siempre entra por parámetro. Aquí viven las decisiones que parecen
 * triviales y no lo son (qué cuenta como volumen, cuándo un peso es un récord,
 * cuándo se rompe una racha de semanas), que es justo donde se cuelan los
 * errores que nadie detecta en meses.
 *
 * Los tipos son estructurales a propósito: no importan nada de Drizzle, así que
 * se pueden testear con objetos literales.
 */

export type SetKind = "calentamiento" | "efectiva" | "fallo" | "dropset";

/** Lo mínimo que necesita una serie para poder medirla. */
export type GymSet = {
  reps: number | null;
  weightKg: number | null;
  kind: SetKind;
};

/** Una serie con la fecha de la sesión a la que pertenece. */
export type HistorySet = GymSet & { date: IsoDate };

/**
 * Una serie de calentamiento no es entrenamiento: contarla infla el tonelaje y
 * ensucia los récords. Es la única razón de ser del campo `kind`.
 */
export function countsAsWork(kind: SetKind): boolean {
  return kind !== "calentamiento";
}

/* ── Carga ────────────────────────────────────────────────────────────────── */

/**
 * 1RM estimado por la fórmula de Epley: `peso × (1 + reps/30)`.
 *
 * Es lo único que permite comparar 8×72,5 con 5×80 y saber cuál es más fuerte
 * (81,8 frente a 93,3: gana el segundo). Sin esto, "progresar" sería mirar el
 * peso e ignorar que has hecho tres repeticiones menos.
 *
 * Con una sola repetición se devuelve el peso tal cual — Epley daría un 3% de
 * más, que sería absurdo cuando el dato ya *es* un 1RM real. Por encima de unas
 * 12 repeticiones la fórmula pierde fiabilidad, pero se calcula igual: es mejor
 * una estimación con ruido que un hueco en la gráfica.
 */
export function epley1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

/** Tonelaje de una serie: repeticiones por peso. */
export function setVolume(reps: number | null, weightKg: number | null): number {
  if (!reps || !weightKg || reps <= 0 || weightKg <= 0) return 0;
  return reps * weightKg;
}

/** Tonelaje de un conjunto de series, **excluyendo el calentamiento**. */
export function sessionVolume(sets: GymSet[]): number {
  return sets.reduce(
    (total, s) => (countsAsWork(s.kind) ? total + setVolume(s.reps, s.weightKg) : total),
    0,
  );
}

/** Cuántas series efectivas hay (sin contar calentamientos). */
export function workingSetCount(sets: GymSet[]): number {
  return sets.filter((s) => countsAsWork(s.kind)).length;
}

/* ── Tiempo ───────────────────────────────────────────────────────────────── */

/**
 * Segundos a `m:ss`, o a `h:mm:ss` cuando pasa de la hora.
 *
 * Los minutos y segundos van siempre con dos dígitos salvo el primer grupo, que
 * es el que manda: `"1:28"`, `"12:05"`, `"1:02:15"`. Los negativos se tratan
 * como cero — un cronómetro nunca debe mostrar un tiempo negativo por un desfase
 * de reloj.
 */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Segundos a un texto corto y legible: `"1 h 12 min"`, `"48 min"`. */
export function formatMinutes(totalSeconds: number): string {
  const minutes = Math.max(0, Math.round(totalSeconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/* ── Volumen por grupo muscular ───────────────────────────────────────────── */

export type MuscleVolume = {
  muscleGroup: string;
  volume: number;
  sets: number;
};

/**
 * Reparte el tonelaje entre grupos musculares. Sirve para ver desequilibrios:
 * cuatro semanas empujando y ninguna tirando se ve aquí antes que en el espejo.
 *
 * Las series sin grupo muscular conocido (las heredadas de texto libre) se
 * agrupan bajo `"otros"` en vez de descartarse: perder tonelaje en silencio
 * haría que los totales no cuadrasen y nadie sabría por qué.
 */
export function volumeByMuscle(
  sets: (GymSet & { muscleGroup?: string | null })[],
): MuscleVolume[] {
  const byGroup = new Map<string, MuscleVolume>();

  for (const s of sets) {
    if (!countsAsWork(s.kind)) continue;
    const volume = setVolume(s.reps, s.weightKg);
    const group = s.muscleGroup ?? "otros";

    const current = byGroup.get(group);
    if (current) {
      current.volume += volume;
      current.sets += 1;
    } else {
      byGroup.set(group, { muscleGroup: group, volume, sets: 1 });
    }
  }

  return [...byGroup.values()].sort((a, b) => b.volume - a.volume);
}

/* ── Récords ──────────────────────────────────────────────────────────────── */

/** No se llama `Record` para no pisar la utilidad homónima de TypeScript. */
export type SetRecord = {
  value: number;
  reps: number;
  weightKg: number;
  date: IsoDate;
};

export type ExerciseRecords = {
  /** El peso más alto movido, sin importar las repeticiones. */
  bestWeight: SetRecord | null;
  /** El 1RM estimado más alto. Es el récord que de verdad mide fuerza. */
  bestE1rm: SetRecord | null;
  /** La serie con más tonelaje. Mide capacidad de trabajo, no fuerza pico. */
  bestVolume: SetRecord | null;
};

export const NO_RECORDS: ExerciseRecords = {
  bestWeight: null,
  bestE1rm: null,
  bestVolume: null,
};

/**
 * Los mejores registros de un ejercicio a partir de su histórico.
 *
 * Ante un empate gana el **más antiguo**: si moviste 100 kg en junio y otra vez
 * en julio, el récord se estableció en junio. Guardar la fecha reciente diría
 * que has mejorado cuando lo que has hecho es igualar.
 */
export function detectRecords(history: HistorySet[]): ExerciseRecords {
  const usable = history
    .filter((s) => countsAsWork(s.kind) && s.reps && s.reps > 0 && s.weightKg && s.weightKg > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  let bestWeight: SetRecord | null = null;
  let bestE1rm: SetRecord | null = null;
  let bestVolume: SetRecord | null = null;

  for (const s of usable) {
    const reps = s.reps as number;
    const weightKg = s.weightKg as number;
    const candidate = { reps, weightKg, date: s.date };

    if (!bestWeight || weightKg > bestWeight.value) {
      bestWeight = { ...candidate, value: weightKg };
    }
    const e1rm = epley1RM(weightKg, reps);
    if (!bestE1rm || e1rm > bestE1rm.value) {
      bestE1rm = { ...candidate, value: e1rm };
    }
    const volume = setVolume(reps, weightKg);
    if (!bestVolume || volume > bestVolume.value) {
      bestVolume = { ...candidate, value: volume };
    }
  }

  return { bestWeight, bestE1rm, bestVolume };
}

export type NewRecords = {
  weight: boolean;
  e1rm: boolean;
  volume: boolean;
};

/**
 * Si una serie recién hecha bate alguno de los récords conocidos.
 *
 * Se evalúa contra los récords cargados al empezar la sesión, así que funciona
 * sin red. Estricto mayor: igualar no es batir, y avisar de un empate como si
 * fuera un récord acabaría con que el aviso se ignore.
 */
export function isNewRecord(
  set: { reps: number | null; weightKg: number | null; kind: SetKind },
  records: ExerciseRecords,
): NewRecords {
  const none: NewRecords = { weight: false, e1rm: false, volume: false };
  if (!countsAsWork(set.kind)) return none;
  if (!set.reps || set.reps <= 0 || !set.weightKg || set.weightKg <= 0) return none;

  return {
    weight: !records.bestWeight || set.weightKg > records.bestWeight.value,
    e1rm:
      !records.bestE1rm ||
      epley1RM(set.weightKg, set.reps) > records.bestE1rm.value,
    volume:
      !records.bestVolume ||
      setVolume(set.reps, set.weightKg) > records.bestVolume.value,
  };
}

/** ¿Ha batido algo? Para decidir si sale el aviso. */
export function hasAnyRecord(records: NewRecords): boolean {
  return records.weight || records.e1rm || records.volume;
}

/* ── Asistencia ───────────────────────────────────────────────────────────── */

/** Tonelaje por día, para pintar la intensidad del calendario. */
export function volumeByDate(sets: HistorySet[]): Map<IsoDate, number> {
  const byDate = new Map<IsoDate, number>();
  for (const s of sets) {
    if (!countsAsWork(s.kind)) continue;
    byDate.set(s.date, (byDate.get(s.date) ?? 0) + setVolume(s.reps, s.weightKg));
  }
  return byDate;
}

export type WeekAttendance = { weekStart: IsoDate; sessions: number };

/**
 * Sesiones por semana ISO, de la más antigua a la más reciente, incluyendo las
 * semanas a cero. Sin los ceros la gráfica mentiría: una semana sin entrenar
 * desaparecería en vez de verse como el hueco que es.
 */
export function sessionsPerWeek(
  dates: Iterable<IsoDate>,
  today: IsoDate,
  weeks: number,
): WeekAttendance[] {
  const counts = new Map<IsoDate, number>();
  for (const date of dates) {
    const start = weekStart(date);
    counts.set(start, (counts.get(start) ?? 0) + 1);
  }

  const currentWeek = weekStart(today);
  const out: WeekAttendance[] = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const start = addDays(currentWeek, -i * 7);
    out.push({ weekStart: start, sessions: counts.get(start) ?? 0 });
  }
  return out;
}

/**
 * Semanas consecutivas cumpliendo un mínimo de sesiones, hasta hoy.
 *
 * La semana en curso solo rompe la racha si ya está cumplida o si no le queda
 * margen; mientras esté a medias no cuenta en contra. Sin esa regla, la racha
 * marcaría 0 cada lunes por la mañana y el número dejaría de servir justo cuando
 * más motiva verlo — es la misma decisión que en `computeStreak` de hábitos.
 */
export function weekStreak(
  dates: Iterable<IsoDate>,
  today: IsoDate,
  minPerWeek = 3,
): number {
  const counts = new Map<IsoDate, number>();
  for (const date of dates) {
    const start = weekStart(date);
    counts.set(start, (counts.get(start) ?? 0) + 1);
  }

  const currentWeek = weekStart(today);
  let streak = 0;

  // La semana en curso solo suma si ya llegó al mínimo.
  if ((counts.get(currentWeek) ?? 0) >= minPerWeek) streak += 1;

  // Hacia atrás desde la semana anterior, sin perdón.
  let cursor = addDays(currentWeek, -7);
  while ((counts.get(cursor) ?? 0) >= minPerWeek) {
    streak += 1;
    cursor = addDays(cursor, -7);
  }

  return streak;
}

/* ── Progresión ───────────────────────────────────────────────────────────── */

/**
 * Qué peso proponer para el próximo ejercicio.
 *
 * La regla es la de la doble progresión, que es la que hace que una rutina con
 * rangos de repeticiones funcione: mientras no cierres el extremo alto del rango
 * en **todas** las series, repites peso; cuando lo cierras, subes un salto.
 *
 * Devuelve `null` si no hay histórico — el llamante decide qué hacer entonces
 * (normalmente, dejar el campo vacío y que lo ponga la persona).
 */
export function nextTargetWeight(
  lastSets: GymSet[],
  targetRepsMax: number,
  increment = 2.5,
): { weightKg: number; suggestUp: boolean } | null {
  const working = lastSets.filter(
    (s) => countsAsWork(s.kind) && s.weightKg != null && s.reps != null,
  );
  if (working.length === 0) return null;

  // El peso de referencia es el más alto de la última vez.
  const weightKg = Math.max(...working.map((s) => s.weightKg as number));
  const atTopWeight = working.filter((s) => s.weightKg === weightKg);
  const allHitTop = atTopWeight.every((s) => (s.reps as number) >= targetRepsMax);

  return allHitTop
    ? { weightKg: roundToPlate(weightKg + increment), suggestUp: true }
    : { weightKg, suggestUp: false };
}

/**
 * Redondea a incrementos de 1,25 kg, que es el disco más pequeño que hay en un
 * gimnasio normal. Proponer 71,3 kg sería proponer algo imposible de cargar.
 */
export function roundToPlate(weightKg: number, step = 1.25): number {
  return Math.round(weightKg / step) * step;
}

/**
 * Serie con más peso de un conjunto, para resumir "lo que hiciste la última vez".
 * Ante empate de peso, la de más repeticiones.
 */
export function topSet(sets: GymSet[]): GymSet | null {
  const working = sets.filter((s) => countsAsWork(s.kind) && s.weightKg != null);
  if (working.length === 0) return null;

  return working.reduce((best, s) => {
    const bw = best.weightKg ?? 0;
    const sw = s.weightKg ?? 0;
    if (sw > bw) return s;
    if (sw === bw && (s.reps ?? 0) > (best.reps ?? 0)) return s;
    return best;
  });
}

/**
 * Tendencia del 1RM estimado de un ejercicio a lo largo de sus sesiones.
 * Reutiliza el `trend` de metrics, que compara medias de mitades en vez de
 * primer contra último punto — una sesión mala no debería voltear la lectura.
 */
export function e1rmSeries(history: HistorySet[]): { date: IsoDate; e1rm: number }[] {
  const byDate = new Map<IsoDate, number>();
  for (const s of history) {
    if (!countsAsWork(s.kind) || !s.reps || !s.weightKg) continue;
    const e1rm = epley1RM(s.weightKg, s.reps);
    const current = byDate.get(s.date);
    // Por sesión se guarda el mejor 1RM estimado del día.
    if (current == null || e1rm > current) byDate.set(s.date, e1rm);
  }

  return [...byDate.entries()]
    .map(([date, e1rm]) => ({ date, e1rm }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
