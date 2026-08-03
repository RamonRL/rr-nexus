"use client";

import { cancelSessionAction, syncSessionAction } from "@/app/(app)/gimnasio/actions";
import type { PlannedExercise } from "@/db/gym-queries";
import type { SetKind } from "@/lib/gym";
import type { IsoDate } from "@/lib/metrics";

/**
 * La sesión de entrenamiento vive **en el móvil**, no en el servidor.
 *
 * Es la decisión que sostiene todo el módulo: en el sótano de un gimnasio no hay
 * cobertura, y una app que pierde las tres últimas series el día que falla la red
 * se abandona esa misma semana. Así que cada serie se escribe primero en
 * `localStorage` —de forma síncrona, antes de tocar la red— y la sincronización
 * ocurre después, cuando se pueda.
 *
 * Todo lo que se sube lleva un `clientId` generado aquí, y el servidor escribe
 * con `ON CONFLICT DO UPDATE`. Reintentar es gratis y un doble toque no duplica.
 *
 * También se persiste el estado de la interfaz (ejercicio actual, descanso en
 * marcha) porque iOS suspende y a veces **mata** la app: al volver hay que
 * reconstruir la pantalla exactamente donde estaba.
 */

const STORAGE_KEY = "rr-nexus:gym:sesion";

export type LocalSet = {
  clientId: string;
  exerciseId: number | null;
  exercise: string;
  setIndex: number;
  kind: SetKind;
  reps: number | null;
  weightKg: number | null;
  loadSeconds: number | null;
  restSec: number | null;
  note: string | null;
  /** Epoch en segundos. */
  completedAt: number | null;
};

export type LocalSession = {
  clientId: string;
  date: IsoDate;
  name: string;
  routineSlug: string | null;
  routineId: number | null;
  /** Epoch en segundos. */
  startedAt: number;
  finishedAt: number | null;
  status: "en-curso" | "terminada";
  notes: string | null;
  sets: LocalSet[];

  /**
   * El plan se copia aquí al empezar, con los pesos de la última vez y los
   * récords ya resueltos. Es lo que permite reanudar la sesión sin pedir nada al
   * servidor: en el gimnasio no hay a quién preguntar.
   */
  plan: PlannedExercise[];

  /* Estado de interfaz que debe sobrevivir a que el sistema mate la app. */
  currentExerciseIndex: number;
  /** Milisegundos, para poder derivar el cronómetro. */
  restStartedAtMs: number | null;
  restDurationSec: number | null;
  loadStartedAtMs: number | null;

  /* Sincronización. */
  lastSyncedAt: number | null;
  pendingSync: boolean;
  lastSyncError: string | null;
};

type Listener = () => void;

let state: LocalSession | null = null;
let hydrated = false;
const listeners = new Set<Listener>();

/* ── Persistencia ─────────────────────────────────────────────────────────── */

function hydrate(): void {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state = raw ? (JSON.parse(raw) as LocalSession) : null;
  } catch {
    // Un JSON corrupto no puede impedir abrir la app.
    state = null;
  }
}

function persist(): void {
  if (typeof window === "undefined") return;
  try {
    if (state) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Almacenamiento lleno o modo privado: la sesión sigue en memoria.
  }
}

function emit(): void {
  for (const listener of listeners) listener();
}

/** Escribe en local **antes** de intentar nada por la red. */
function commit(next: LocalSession | null, { sync = true } = {}): void {
  state = next;
  persist();
  emit();
  if (sync && next) void flush();
}

/* ── Integración con React ────────────────────────────────────────────────── */

export function subscribe(listener: Listener): () => void {
  hydrate();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSnapshot(): LocalSession | null {
  hydrate();
  return state;
}

/** En el servidor no hay sesión local: el árbol se hidrata y ya aparece. */
export function getServerSnapshot(): LocalSession | null {
  return null;
}

/* ── Utilidades ───────────────────────────────────────────────────────────── */

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const nowSec = () => Math.floor(Date.now() / 1000);

/* ── Ciclo de vida de la sesión ───────────────────────────────────────────── */

export function startSession(input: {
  date: IsoDate;
  name: string;
  routineSlug: string | null;
  routineId: number | null;
  plan: PlannedExercise[];
}): LocalSession {
  const session: LocalSession = {
    clientId: newId(),
    date: input.date,
    name: input.name,
    routineSlug: input.routineSlug,
    routineId: input.routineId,
    startedAt: nowSec(),
    finishedAt: null,
    status: "en-curso",
    notes: null,
    sets: [],
    plan: input.plan,
    currentExerciseIndex: 0,
    restStartedAtMs: null,
    restDurationSec: null,
    loadStartedAtMs: null,
    lastSyncedAt: null,
    pendingSync: true,
    lastSyncError: null,
  };
  commit(session);
  return session;
}

/**
 * Registra una serie. El `setIndex` se recalcula sobre la marcha para que borrar
 * una serie del medio no deje huecos en la numeración.
 */
export function logSet(input: {
  exerciseId: number | null;
  exercise: string;
  kind: SetKind;
  reps: number | null;
  weightKg: number | null;
  loadSeconds?: number | null;
  restSec?: number | null;
  note?: string | null;
}): LocalSet | null {
  if (!state) return null;

  const set: LocalSet = {
    clientId: newId(),
    exerciseId: input.exerciseId,
    exercise: input.exercise,
    setIndex: state.sets.length + 1,
    kind: input.kind,
    reps: input.reps,
    weightKg: input.weightKg,
    loadSeconds: input.loadSeconds ?? null,
    restSec: input.restSec ?? null,
    note: input.note ?? null,
    completedAt: nowSec(),
  };

  commit({
    ...state,
    sets: [...state.sets, set],
    // Registrar una serie cierra el cronómetro de carga si estaba en marcha.
    loadStartedAtMs: null,
    pendingSync: true,
  });

  return set;
}

/** Borra una serie por su id local, renumerando el resto. */
export function removeSet(clientId: string): void {
  if (!state) return;
  const sets = state.sets
    .filter((s) => s.clientId !== clientId)
    .map((s, i) => ({ ...s, setIndex: i + 1 }));
  commit({ ...state, sets, pendingSync: true });
}

export function updateSet(clientId: string, patch: Partial<Omit<LocalSet, "clientId">>): void {
  if (!state) return;
  const sets = state.sets.map((s) => (s.clientId === clientId ? { ...s, ...patch } : s));
  commit({ ...state, sets, pendingSync: true });
}

/**
 * Añade un ejercicio al plan sobre la marcha: la máquina ocupada, un extra que
 * apetece, o una sesión libre que se construye entera en el momento.
 */
export function addExerciseToPlan(exercise: PlannedExercise): void {
  if (!state) return;
  if (state.plan.some((p) => p.exerciseId === exercise.exerciseId)) {
    // Ya estaba: se salta a él en vez de duplicarlo.
    const index = state.plan.findIndex((p) => p.exerciseId === exercise.exerciseId);
    commit({ ...state, currentExerciseIndex: index }, { sync: false });
    return;
  }
  commit(
    {
      ...state,
      plan: [...state.plan, exercise],
      currentExerciseIndex: state.plan.length,
    },
    { sync: false },
  );
}

/**
 * Sube o baja el número de series previstas de un ejercicio, solo para esta
 * sesión. La rutina guardada no se toca: hoy te sobra una serie o te sobra
 * energía, y eso no debería reescribir el plan de todas las semanas.
 */
export function adjustPlannedSets(exerciseId: number, delta: number): void {
  if (!state) return;
  const done = state.sets.filter(
    (s) => s.exerciseId === exerciseId && s.kind !== "calentamiento",
  ).length;

  const plan = state.plan.map((p) =>
    p.exerciseId === exerciseId
      ? // Nunca por debajo de lo ya registrado: quitar una serie que existe se
        // hace borrándola, no bajando el objetivo.
        { ...p, targetSets: Math.max(done, Math.max(1, p.targetSets + delta)) }
      : p,
  );
  commit({ ...state, plan }, { sync: false });
}

/**
 * Cambia un ejercicio por otro sobre la marcha — la máquina ocupada, el banco
 * lleno. Las series ya registradas del ejercicio anterior **se conservan**: se
 * hicieron, y borrarlas por cambiar de plan sería perder trabajo real.
 */
export function replaceExercise(index: number, replacement: PlannedExercise): void {
  if (!state) return;
  if (index < 0 || index >= state.plan.length) return;
  // Si ya estaba en el plan, se mueve en vez de duplicarse.
  if (state.plan.some((p, i) => p.exerciseId === replacement.exerciseId && i !== index)) {
    return;
  }
  const plan = state.plan.map((p, i) => (i === index ? replacement : p));
  commit({ ...state, plan }, { sync: false });
}

/**
 * Refleja en el plan local la nota que se acaba de guardar en el servidor, para
 * verla al instante sin recargar la pantalla.
 */
export function setExerciseNotes(exerciseId: number, notes: string | null): void {
  if (!state) return;
  const plan = state.plan.map((p) =>
    p.exerciseId === exerciseId ? { ...p, notes } : p,
  );
  commit({ ...state, plan }, { sync: false });
}

/** Mueve un ejercicio en el orden del plan, arrastrando el índice actual. */
export function moveExercise(index: number, delta: number): void {
  if (!state) return;
  const target = index + delta;
  if (target < 0 || target >= state.plan.length) return;

  const plan = [...state.plan];
  [plan[index], plan[target]] = [plan[target], plan[index]];

  // Si se movía el ejercicio en pantalla, la vista lo sigue.
  const current =
    state.currentExerciseIndex === index
      ? target
      : state.currentExerciseIndex === target
        ? index
        : state.currentExerciseIndex;

  commit({ ...state, plan, currentExerciseIndex: current }, { sync: false });
}

/** Saca un ejercicio del plan. Sus series registradas se conservan. */
export function removeExerciseFromPlan(index: number): void {
  if (!state) return;
  if (state.plan.length <= 1) return;
  const plan = state.plan.filter((_, i) => i !== index);
  const current = Math.min(state.currentExerciseIndex, plan.length - 1);
  commit({ ...state, plan, currentExerciseIndex: current }, { sync: false });
}

export function setCurrentExercise(index: number): void {
  if (!state) return;
  // No se sincroniza: es estado de interfaz, no un dato del entrenamiento.
  commit({ ...state, currentExerciseIndex: Math.max(0, index) }, { sync: false });
}

export function setNotes(notes: string): void {
  if (!state) return;
  commit({ ...state, notes: notes.trim() || null, pendingSync: true });
}

/* ── Cronómetros ──────────────────────────────────────────────────────────── */

export function startRest(durationSec: number): void {
  if (!state) return;
  commit(
    { ...state, restStartedAtMs: Date.now(), restDurationSec: durationSec },
    { sync: false },
  );
}

/** Suma o resta al descanso en curso. Nunca por debajo de 30 s. */
export function addRest(deltaSec: number): void {
  if (!state || state.restDurationSec == null) return;
  const next = Math.max(30, state.restDurationSec + deltaSec);
  commit({ ...state, restDurationSec: next }, { sync: false });
}

export function stopRest(): void {
  if (!state) return;
  commit({ ...state, restStartedAtMs: null, restDurationSec: null }, { sync: false });
}

export function startLoadTimer(): void {
  if (!state) return;
  commit({ ...state, loadStartedAtMs: Date.now() }, { sync: false });
}

export function cancelLoadTimer(): void {
  if (!state) return;
  commit({ ...state, loadStartedAtMs: null }, { sync: false });
}

/* ── Cierre ───────────────────────────────────────────────────────────────── */

export async function finishSession(): Promise<boolean> {
  if (!state) return false;
  commit({
    ...state,
    status: "terminada",
    finishedAt: nowSec(),
    restStartedAtMs: null,
    restDurationSec: null,
    loadStartedAtMs: null,
    pendingSync: true,
  }, { sync: false });

  const ok = await flush();
  // La sesión local solo se descarta cuando el servidor la tiene. Si no hay red,
  // se queda pendiente y se sube en cuanto vuelva.
  if (ok) commit(null, { sync: false });
  return ok;
}

/**
 * Cancela la sesión: la borra del servidor si llegó a subirse, y siempre del
 * móvil.
 *
 * Lo local se limpia **aunque falle la red**. Si no, una sesión cancelada sin
 * cobertura reaparecería al reabrir la app y volvería a intentar subirse, que es
 * exactamente lo contrario de lo que se ha pedido. El coste de equivocarse en
 * esa dirección es una fila huérfana en el servidor; en la otra, una sesión
 * zombi que no hay forma de quitarse de encima.
 */
export async function cancelSession(): Promise<void> {
  const clientId = state?.clientId;
  commit(null, { sync: false });

  if (!clientId) return;
  try {
    await cancelSessionAction({ clientId });
  } catch {
    // Sin red: la copia local ya está borrada, que es lo que importa.
  }
}

/* ── Sincronización ───────────────────────────────────────────────────────── */

let syncing = false;
let syncAgain = false;

/**
 * Sube la sesión entera. Se manda todo cada vez, no solo lo pendiente: así una
 * sincronización perdida se repara sola en el siguiente intento, sin llevar la
 * cuenta de qué llegó.
 */
export async function flush(): Promise<boolean> {
  if (!state) return true;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;

  if (syncing) {
    // Hay un envío en curso: se marca para repetir con el estado más reciente.
    syncAgain = true;
    return false;
  }
  syncing = true;

  try {
    const snapshot = state;
    const result = await syncSessionAction({
      clientId: snapshot.clientId,
      date: snapshot.date,
      name: snapshot.name,
      routineSlug: snapshot.routineSlug,
      routineId: snapshot.routineId,
      startedAt: snapshot.startedAt,
      finishedAt: snapshot.finishedAt,
      status: snapshot.status,
      notes: snapshot.notes,
      sets: snapshot.sets.map((s) => ({
        clientId: s.clientId,
        exerciseId: s.exerciseId,
        exercise: s.exercise,
        setIndex: s.setIndex,
        kind: s.kind,
        reps: s.reps,
        weightKg: s.weightKg,
        loadSeconds: s.loadSeconds,
        restSec: s.restSec,
        note: s.note,
        completedAt: s.completedAt,
      })),
    });

    // El estado puede haber cambiado mientras se enviaba; se parchea el vigente.
    if (state) {
      state = result.ok
        ? { ...state, pendingSync: false, lastSyncedAt: nowSec(), lastSyncError: null }
        : { ...state, pendingSync: true, lastSyncError: result.error };
      persist();
      emit();
    }

    return result.ok;
  } catch {
    // Sin red o servidor caído: se reintentará. No es un error que mostrar.
    if (state) {
      state = { ...state, pendingSync: true };
      persist();
      emit();
    }
    return false;
  } finally {
    syncing = false;
    if (syncAgain) {
      syncAgain = false;
      void flush();
    }
  }
}

/**
 * Reintenta cuando vuelve la red o cuando la app vuelve a primer plano. Se
 * registra una sola vez por carga de página.
 */
let wired = false;
export function wireSyncTriggers(): void {
  if (wired || typeof window === "undefined") return;
  wired = true;

  const retry = () => {
    if (state?.pendingSync) void flush();
  };

  window.addEventListener("online", retry);
  window.addEventListener("pageshow", retry);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") retry();
  });
}
