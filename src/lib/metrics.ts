/**
 * Lógica pura de métricas: rachas, adherencia, tendencias y progreso de metas.
 *
 * Todo aquí son funciones sin efectos, sin acceso a base de datos y sin leer el
 * reloj — el "hoy" siempre entra por parámetro. Eso las hace testeables de
 * verdad, y es donde hace falta: las rachas y las semanas ISO son el sitio
 * clásico donde se cuela un off-by-one que nadie detecta durante meses.
 *
 * Las fechas son cadenas `YYYY-MM-DD`, igual que en el esquema. Se manipulan en
 * UTC a propósito: un día del calendario no tiene hora, y usar la zona local
 * haría que la misma racha valiese distinto según dónde esté el móvil.
 */

/** `YYYY-MM-DD`. */
export type IsoDate = string;

const DAY_MS = 86_400_000;

/** Convierte `YYYY-MM-DD` a epoch ms a medianoche UTC. */
function toUtc(date: IsoDate): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Convierte epoch ms a `YYYY-MM-DD`. */
function fromUtc(ms: number): IsoDate {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Suma (o resta) días a una fecha. */
export function addDays(date: IsoDate, days: number): IsoDate {
  return fromUtc(toUtc(date) + days * DAY_MS);
}

/** Días de diferencia entre dos fechas: positivo si `a` es posterior a `b`. */
export function daysBetween(a: IsoDate, b: IsoDate): number {
  return Math.round((toUtc(a) - toUtc(b)) / DAY_MS);
}

/** Las `n` fechas que terminan en `end`, de la más antigua a la más reciente. */
export function lastNDays(end: IsoDate, n: number): IsoDate[] {
  const out: IsoDate[] = [];
  for (let i = n - 1; i >= 0; i -= 1) out.push(addDays(end, -i));
  return out;
}

/**
 * El lunes de la semana ISO a la que pertenece `date`.
 * `getUTCDay()` devuelve 0 para domingo, así que el domingo retrocede 6 días,
 * no 0: es el final de su semana, no el principio.
 */
export function weekStart(date: IsoDate): IsoDate {
  const dow = new Date(toUtc(date)).getUTCDay();
  return addDays(date, -((dow + 6) % 7));
}

/** Las siete fechas de la semana ISO que contiene `date`, de lunes a domingo. */
export function weekDates(date: IsoDate): IsoDate[] {
  const monday = weekStart(date);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/**
 * Racha de días consecutivos cumplidos que llega hasta hoy.
 *
 * Detalle importante de comportamiento: si hoy todavía no está marcado pero ayer
 * sí, la racha **sigue contando**. Si no, cada mañana la app diría "racha: 0" y
 * el número dejaría de servir para nada justo cuando más motiva verlo. La racha
 * solo se rompe cuando pasa un día entero sin marcar.
 */
export function computeStreak(doneDates: Iterable<IsoDate>, today: IsoDate): number {
  const set = doneDates instanceof Set ? doneDates : new Set(doneDates);
  if (set.size === 0) return 0;

  // Se ancla en hoy si está hecho; si no, en ayer. Más atrás no hay racha viva.
  let cursor: IsoDate;
  if (set.has(today)) cursor = today;
  else if (set.has(addDays(today, -1))) cursor = addDays(today, -1);
  else return 0;

  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** La racha más larga que se haya conseguido nunca, marcada o no hoy. */
export function longestStreak(doneDates: Iterable<IsoDate>): number {
  const sorted = [...new Set(doneDates)].sort();
  let best = 0;
  let run = 0;
  let prev: IsoDate | null = null;

  for (const date of sorted) {
    run = prev !== null && daysBetween(date, prev) === 1 ? run + 1 : 1;
    if (run > best) best = run;
    prev = date;
  }
  return best;
}

/**
 * Cumplimiento de la semana de `today`: cuántos días marcados frente al objetivo.
 *
 * `pct` se limita a 100 aunque se supere el objetivo — pasarse no es un 140% de
 * adherencia, es un objetivo mal puesto.
 */
export function weeklyAdherence(
  doneDates: Iterable<IsoDate>,
  today: IsoDate,
  targetPerWeek: number,
): { done: number; target: number; pct: number } {
  const set = doneDates instanceof Set ? doneDates : new Set(doneDates);
  const done = weekDates(today).filter((d) => set.has(d)).length;
  const target = Math.max(1, targetPerWeek);
  return { done, target, pct: Math.min(100, Math.round((done / target) * 100)) };
}

/**
 * Tendencia de una serie numérica ordenada de antigua a reciente: compara la
 * media de la primera mitad con la de la segunda.
 *
 * Deliberadamente no es "último menos primero": un solo día raro no debería
 * cambiar la lectura de una tendencia de peso.
 */
export function trend(values: number[]): {
  direction: "sube" | "baja" | "estable";
  delta: number;
} {
  if (values.length < 2) return { direction: "estable", delta: 0 };

  const mid = Math.floor(values.length / 2);
  const older = values.slice(0, mid);
  const recent = values.slice(values.length - mid);
  const delta = mean(recent) - mean(older);

  // Umbral relativo: un 0,5% de cambio es ruido de balanza, no una tendencia.
  const threshold = Math.abs(mean(older)) * 0.005;
  if (Math.abs(delta) <= threshold) return { direction: "estable", delta };
  return { direction: delta > 0 ? "sube" : "baja", delta };
}

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Progreso de una meta, tolerando metas descendentes (bajar de peso, gastar menos). */
export function deriveGoalProgress(
  current: number,
  target: number,
  start = 0,
): { pct: number; complete: boolean } {
  const span = target - start;
  if (span === 0) return { pct: current >= target ? 100 : 0, complete: current >= target };

  const raw = ((current - start) / span) * 100;
  const pct = Math.max(0, Math.min(100, Math.round(raw)));
  // Con metas descendentes (target < start) "cumplida" es haber bajado del objetivo.
  const complete = span > 0 ? current >= target : current <= target;
  return { pct, complete };
}
