"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Loader2,
  Square,
  Timer,
  Trash2,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import type { PlannedExercise } from "@/db/gym-queries";
import { Stepper } from "@/components/ui/stepper";
import { ExerciseActions } from "@/components/gym/ExerciseActions";
import { RestTimer } from "@/components/gym/RestTimer";
import { playRecord } from "@/lib/beep";
import {
  formatDuration,
  hasAnyRecord,
  isNewRecord,
  type SetKind,
  sessionVolume,
  workingSetCount,
} from "@/lib/gym";
import * as store from "@/lib/gym-session-store";
import { useElapsedSeconds } from "@/lib/use-elapsed";
import { useWakeLock } from "@/lib/use-wake-lock";
import { cn } from "@/rr-design/components/cn";

const KIND_LABELS: { value: SetKind; label: string }[] = [
  { value: "calentamiento", label: "Calent." },
  { value: "efectiva", label: "Efectiva" },
  { value: "fallo", label: "Al fallo" },
  { value: "dropset", label: "Dropset" },
];

/**
 * La pantalla de entrenamiento.
 *
 * Todo lo que se ve sale del store local, no del servidor: la sesión tiene que
 * funcionar entera sin cobertura. El servidor solo aporta el plan inicial, que se
 * copió a `localStorage` al empezar.
 *
 * El diseño está gobernado por una sola restricción: **se usa de pie, con una
 * mano, entre series**. De ahí que la acción principal viva en el tercio inferior
 * (que es lo que alcanza el pulgar en un móvil de 6,7 pulgadas), que los
 * controles pasen de 44 px, y que el número que importa sea siempre el más grande
 * de la pantalla.
 */
export function LiveSession({ catalog = [] }: { catalog?: PlannedExercise[] }) {
  const router = useRouter();
  const session = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );

  // La pantalla no se apaga mientras haya sesión.
  const { status: wakeStatus } = useWakeLock(session != null);

  useEffect(() => {
    store.wireSyncTriggers();
  }, []);

  // El modo focus fija el documento: sin esto, un gesto de arrastre recargaría
  // la página a mitad de entrenamiento.
  useEffect(() => {
    if (!session) return;
    document.documentElement.classList.add("gym-focus");
    document.body.classList.add("gym-focus");
    return () => {
      document.documentElement.classList.remove("gym-focus");
      document.body.classList.remove("gym-focus");
    };
  }, [session]);

  if (!session) return null;

  /**
   * La pantalla se cuelga de `<body>`, no de donde vive este componente.
   *
   * Es un overlay `fixed` a pantalla completa, y un `fixed` solo se ancla a la
   * ventana mientras ningún ancestro tenga `transform`, `filter` o
   * `backdrop-filter`. El envoltorio de la transición de página anima el
   * `transform`, y con eso el overlay pasaba a medir lo que midiera ese div —en
   * esta ruta, casi nada— dejando el cuerpo de la sesión colapsado a cero.
   *
   * El portal lo saca de ese árbol y lo deja inmune a lo que hagan los
   * ancestros. La alternativa, prohibir transforms por encima, es una regla que
   * nadie recuerda seis meses después.
   */
  return createPortal(
    <SessionScreen
      session={session}
      catalog={catalog}
      wakeStatus={wakeStatus}
      onLeave={() => router.push("/gimnasio")}
    />,
    document.body,
  );
}

function SessionScreen({
  session,
  catalog,
  wakeStatus,
  onLeave,
}: {
  session: store.LocalSession;
  catalog: PlannedExercise[];
  wakeStatus: string;
  onLeave: () => void;
}) {
  const elapsed = useElapsedSeconds(session.startedAt * 1000);
  const [finishing, setFinishing] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const plan = session.plan;
  const index = Math.min(session.currentExerciseIndex, Math.max(0, plan.length - 1));
  const current: PlannedExercise | undefined = plan[index];

  const setsForCurrent = useMemo(
    () => session.sets.filter((s) => s.exerciseId === current?.exerciseId),
    [session.sets, current?.exerciseId],
  );

  // El peso arranca en la sugerencia y luego sigue lo último que se registró.
  const [weight, setWeight] = useState(0);
  const [reps, setReps] = useState(0);
  const [kind, setKind] = useState<SetKind>("efectiva");

  /**
   * Al cambiar de ejercicio hay que recargar los controles. Se hace ajustando el
   * estado **durante el render** comparando contra el ejercicio anterior — que es
   * el patrón que React recomienda para esto — y no con un efecto, que provocaría
   * un render extra y un parpadeo con los valores del ejercicio anterior.
   */
  const [loadedFor, setLoadedFor] = useState<number | null>(null);
  if (current && current.exerciseId !== loadedFor) {
    const last = setsForCurrent.at(-1);
    setLoadedFor(current.exerciseId);
    setWeight(last?.weightKg ?? current.suggestedWeightKg ?? 0);
    setReps(last?.reps ?? current.targetRepsMax);
    setKind("efectiva");
  }

  const loadElapsed = useElapsedSeconds(session.loadStartedAtMs);
  const timing = session.loadStartedAtMs != null;

  const totalVolume = sessionVolume(session.sets);
  const totalSets = workingSetCount(session.sets);

  function handleLog() {
    if (!current) return;

    const loadSeconds = timing ? loadElapsed : null;
    const restTaken = session.restStartedAtMs
      ? Math.round((Date.now() - session.restStartedAtMs) / 1000)
      : null;

    const record = isNewRecord({ reps, weightKg: weight, kind }, current.records);

    store.logSet({
      exerciseId: current.exerciseId,
      exercise: current.name,
      kind,
      reps,
      weightKg: current.isBodyweight ? weight : weight,
      loadSeconds,
      restSec: restTaken,
    });

    if (hasAnyRecord(record)) {
      playRecord();
      const what = record.weight
        ? "Peso máximo"
        : record.e1rm
          ? "Mejor 1RM estimado"
          : "Mejor serie";
      toast.success(`${what} en ${current.name}`, {
        description: `${reps} × ${formatWeight(weight, current.isBodyweight)}`,
      });
    }

    store.startRest(current.restSec);
  }

  function handleDiscard() {
    // Doble toque: el primero pide confirmación y se olvida sola a los 6 s, para
    // que un "sí, descartar" no se quede armado esperando un roce.
    if (!confirmDiscard) {
      setConfirmDiscard(true);
      window.setTimeout(() => setConfirmDiscard(false), 6000);
      return;
    }
    setDiscarding(true);
    void store.cancelSession().then(() => {
      setDiscarding(false);
      toast.success("Sesión descartada");
      onLeave();
    });
  }

  function handleFinish() {
    if (!confirmFinish) {
      setConfirmFinish(true);
      window.setTimeout(() => setConfirmFinish(false), 4000);
      return;
    }
    setFinishing(true);
    void store.finishSession().then((ok) => {
      setFinishing(false);
      if (ok) {
        toast.success("Sesión guardada", {
          description: `${totalSets} series · ${formatDuration(elapsed)}`,
        });
        onLeave();
      } else {
        toast.error("Guardada en el móvil, pendiente de subir", {
          description: "Se subirá sola en cuanto haya conexión.",
        });
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-bg">
      {/* ── Cabecera ─────────────────────────────────────────────────────── */}
      <header className="pt-safe shrink-0 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 py-2.5">
          <span className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="relative flex size-2 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-70 motion-reduce:animate-none" />
              <span className="relative inline-flex size-2 rounded-full bg-accent" />
            </span>
            <span className="truncate font-mono text-[0.6rem] uppercase tracking-[0.24em] text-muted-foreground">
              {session.name}
            </span>
          </span>

          <span className="tabular shrink-0 font-display text-xl leading-none text-foreground">
            {formatDuration(elapsed)}
          </span>

          <button
            type="button"
            onClick={handleFinish}
            disabled={finishing}
            className={cn(
              "no-touch-delay inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-2 font-mono text-[0.6rem] uppercase tracking-[0.18em] outline-none",
              "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
              confirmFinish
                ? "border-danger bg-danger/10 text-danger"
                : "border-border text-muted-foreground hover:border-accent/50 hover:text-foreground",
            )}
          >
            {finishing ? (
              <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
            ) : (
              <Square className="size-3.5" />
            )}
            {confirmFinish ? "¿Seguro?" : "Terminar"}
          </button>
        </div>

        {/* Avisos honestos: pantalla y sincronización. */}
        {(wakeStatus === "rechazado" || session.pendingSync) && (
          <div className="mx-auto flex w-full max-w-2xl flex-wrap gap-x-4 gap-y-1 px-4 pb-2 font-mono text-[0.55rem] uppercase tracking-[0.16em]">
            {wakeStatus === "rechazado" ? (
              <span className="text-warning">
                La pantalla se apagará · desactiva el modo de bajo consumo
              </span>
            ) : null}
            {session.pendingSync ? (
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <CloudOff className="size-3" />
                Sin subir · guardado en el móvil
              </span>
            ) : null}
          </div>
        )}
      </header>

      {/* ── Cuerpo ───────────────────────────────────────────────────────── */}
      <div className="sidebar-scroll-hover min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-2xl px-4 py-4">
          {current ? (
            <>
              <ExerciseNav
                plan={plan}
                index={index}
                sets={session.sets}
                onSelect={(i) => store.setCurrentExercise(i)}
              />

              <section className="mt-5 flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h1 className="font-display text-3xl leading-none">{current.name}</h1>
                  <p className="mt-2 font-mono text-[0.55rem] uppercase tracking-[0.24em] text-muted-foreground">
                    {current.muscleGroup} · {current.targetSets} × {current.targetRepsMin}–
                    {current.targetRepsMax}
                  </p>
                  <LastTime exercise={current} />

                  {/* La nota de puesta a punto, con borde izquierdo para que se
                      lea como una anotación y no como un dato más. */}
                  {current.notes ? (
                    <p className="mt-3 border-l-2 border-border pl-3 font-editorial text-sm text-muted-foreground">
                      {current.notes}
                    </p>
                  ) : null}
                </div>

                <ExerciseActions
                  plan={plan}
                  index={index}
                  catalog={catalog}
                  loggedSets={
                    setsForCurrent.filter((s) => s.kind !== "calentamiento").length
                  }
                  onAdjustSets={(delta) =>
                    store.adjustPlannedSets(current.exerciseId, delta)
                  }
                  onMove={(delta) => store.moveExercise(index, delta)}
                  onReplace={(exercise) => store.replaceExercise(index, exercise)}
                  onRemove={() => store.removeExerciseFromPlan(index)}
                  onNotesSaved={(notes) =>
                    store.setExerciseNotes(current.exerciseId, notes)
                  }
                />
              </section>

              <SetList
                sets={setsForCurrent}
                targetSets={current.targetSets}
                isBodyweight={current.isBodyweight}
                onRemove={(id) => store.removeSet(id)}
              />
            </>
          ) : (
            <p className="py-10 text-center font-editorial text-sm text-muted-foreground">
              Esta sesión no tiene ejercicios todavía.
            </p>
          )}

          {/* Resumen de la sesión, discreto y al final. */}
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-1 border-t border-border pt-4 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground/70">
            <span>{totalSets} series</span>
            {totalVolume > 0 ? (
              <span className="tabular">
                {Math.round(totalVolume).toLocaleString("es-ES")} kg movidos
              </span>
            ) : null}
          </div>

          {/* Descartar vive aquí abajo, al final del scroll y lejos del botón de
              registrar: una acción destructiva no debe compartir la zona del
              pulgar con la que se pulsa cincuenta veces por sesión. */}
          <div className="mt-6 flex flex-col items-start gap-2 pb-2">
            <button
              type="button"
              onClick={handleDiscard}
              disabled={discarding}
              className={cn(
                "no-touch-delay inline-flex items-center gap-2 rounded-md border px-3.5 py-2 font-mono text-[0.58rem] uppercase tracking-[0.18em] outline-none",
                "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
                confirmDiscard
                  ? "border-danger bg-danger/10 text-danger"
                  : "border-border text-muted-foreground/70 hover:border-danger/50 hover:text-danger",
              )}
            >
              {discarding ? (
                <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
              ) : (
                <Trash2 className="size-3.5" />
              )}
              {confirmDiscard ? "Sí, descartar y perder las series" : "Descartar sesión"}
            </button>
            {confirmDiscard ? (
              <p className="font-editorial text-xs text-muted-foreground">
                Se borrarán las {totalSets} series registradas. No se puede
                deshacer.
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {/* ── Barra de acción ──────────────────────────────────────────────── */}
      {/* La barra de acción es lo que se toca entre series, así que se lleva el
          tercio inferior entero: números grandes, botones de 4 rem y aire. */}
      <footer className="pb-safe-min shrink-0 border-t border-border bg-surface/95 px-4 pt-5 backdrop-blur">
        <div className="mx-auto w-full max-w-2xl">
          {session.restStartedAtMs != null && session.restDurationSec != null ? (
            <RestTimer
              startedAtMs={session.restStartedAtMs}
              durationSec={session.restDurationSec}
              onAdd={(s) => store.addRest(s)}
              onSkip={() => store.stopRest()}
            />
          ) : current ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-end gap-3">
                <Stepper
                  className="flex-1"
                  label={current.isBodyweight ? "Lastre" : "Peso"}
                  suffix="kg"
                  value={weight}
                  onChange={setWeight}
                  step={2.5}
                  decimals
                  size="lg"
                />
                <Stepper
                  className="flex-1"
                  label="Reps"
                  value={reps}
                  onChange={setReps}
                  step={1}
                  min={0}
                  max={100}
                  size="lg"
                />
              </div>

              <div className="flex gap-1.5">
                {KIND_LABELS.map((k) => (
                  <button
                    key={k.value}
                    type="button"
                    onClick={() => setKind(k.value)}
                    aria-pressed={kind === k.value}
                    className={cn(
                      "no-touch-delay h-10 flex-1 rounded-md border px-2 font-mono text-[0.58rem] uppercase tracking-[0.12em] outline-none",
                      "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
                      kind === k.value
                        ? "border-accent/60 bg-accent/10 text-foreground"
                        : "border-border bg-surface text-muted-foreground",
                    )}
                  >
                    {k.label}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    timing ? store.cancelLoadTimer() : store.startLoadTimer()
                  }
                  className={cn(
                    "no-touch-delay flex h-16 w-32 shrink-0 flex-col items-center justify-center gap-1 rounded-md border outline-none",
                    "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
                    timing
                      ? "border-accent bg-accent/10 text-foreground"
                      : "border-border bg-surface text-muted-foreground",
                  )}
                >
                  <Timer className="size-5" />
                  <span className="tabular font-mono text-[0.62rem] uppercase tracking-[0.12em]">
                    {timing ? formatDuration(loadElapsed) : "Cronometrar"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleLog}
                  className={cn(
                    "no-touch-delay flex h-16 flex-1 items-center justify-center gap-2.5 rounded-md bg-primary text-primary-foreground shadow-accent outline-none",
                    "transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] active:scale-[0.98]",
                    "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
                    "motion-reduce:transition-none motion-reduce:active:scale-100",
                  )}
                >
                  <Check className="size-6" strokeWidth={3} />
                  <span className="font-mono text-[0.78rem] uppercase tracking-[0.2em]">
                    {timing ? "Terminar serie" : "Registrar"}
                  </span>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </footer>
    </div>
  );
}

/* ── Piezas ───────────────────────────────────────────────────────────────── */

function ExerciseNav({
  plan,
  index,
  sets,
  onSelect,
}: {
  plan: PlannedExercise[];
  index: number;
  sets: store.LocalSet[];
  onSelect: (index: number) => void;
}) {
  const done = (exerciseId: number) =>
    sets.filter((s) => s.exerciseId === exerciseId && s.kind !== "calentamiento").length;

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onSelect(index - 1)}
        disabled={index === 0}
        aria-label="Ejercicio anterior"
        className="no-touch-delay grid size-9 shrink-0 place-items-center rounded-md border border-border text-muted-foreground outline-none transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-30"
      >
        <ChevronLeft className="size-4" />
      </button>

      {/* Barra de progreso por ejercicio: un segmento por ejercicio del plan. */}
      <div className="flex min-w-0 flex-1 gap-1">
        {plan.map((p, i) => {
          const complete = done(p.exerciseId) >= p.targetSets;
          return (
            <button
              key={p.exerciseId}
              type="button"
              onClick={() => onSelect(i)}
              aria-label={p.name}
              aria-current={i === index ? "step" : undefined}
              className={cn(
                "no-touch-delay h-1.5 min-w-0 flex-1 rounded-full outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-accent",
                i === index
                  ? "bg-accent"
                  : complete
                    ? "bg-success/60"
                    : "bg-surface-3",
              )}
            />
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onSelect(index + 1)}
        disabled={index >= plan.length - 1}
        aria-label="Ejercicio siguiente"
        className="no-touch-delay grid size-9 shrink-0 place-items-center rounded-md border border-border text-muted-foreground outline-none transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-30"
      >
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}

/** Lo que hiciste la última vez. Es la información más útil de toda la pantalla. */
function LastTime({ exercise }: { exercise: PlannedExercise }) {
  if (exercise.lastSets.length === 0) {
    return (
      <p className="mt-3 font-editorial text-sm text-muted-foreground">
        Primera vez con este ejercicio. Empieza cómodo.
      </p>
    );
  }

  const weights = [...new Set(exercise.lastSets.map((s) => s.weightKg ?? 0))];
  const sameWeight = weights.length === 1;

  return (
    <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground/70">
        La última vez
      </span>
      <span className="tabular font-editorial text-sm text-foreground/85">
        {sameWeight && !exercise.isBodyweight ? (
          <>
            {formatWeight(weights[0], exercise.isBodyweight)} ×{" "}
            {exercise.lastSets.map((s) => s.reps ?? "—").join(" · ")}
          </>
        ) : (
          exercise.lastSets
            .map((s) => `${s.reps ?? "—"}×${formatWeight(s.weightKg ?? 0, exercise.isBodyweight)}`)
            .join(" · ")
        )}
      </span>
      {exercise.suggestUp ? (
        <span className="inline-flex items-center gap-1 font-mono text-[0.55rem] uppercase tracking-[0.16em] text-success">
          <Trophy className="size-3" />
          toca subir
        </span>
      ) : null}
    </div>
  );
}

function SetList({
  sets,
  targetSets,
  isBodyweight,
  onRemove,
}: {
  sets: store.LocalSet[];
  targetSets: number;
  isBodyweight: boolean;
  onRemove: (clientId: string) => void;
}) {
  const pending = Math.max(0, targetSets - sets.filter((s) => s.kind !== "calentamiento").length);

  return (
    <ul className="mt-5 flex flex-col gap-1.5">
      {sets.map((s, i) => (
        <li
          key={s.clientId}
          className="flex items-center gap-3 rounded-md border border-border bg-surface px-3 py-2.5"
        >
          <span className="tabular w-5 shrink-0 font-mono text-[0.62rem] text-muted-foreground/60">
            {i + 1}
          </span>
          <span className="tabular min-w-0 flex-1 font-display text-lg leading-none">
            {s.reps ?? "—"} × {formatWeight(s.weightKg ?? 0, isBodyweight)}
          </span>
          {s.kind !== "efectiva" ? (
            <span className="shrink-0 font-mono text-[0.5rem] uppercase tracking-[0.16em] text-muted-foreground">
              {KIND_LABELS.find((k) => k.value === s.kind)?.label}
            </span>
          ) : null}
          {s.loadSeconds ? (
            <span className="tabular shrink-0 font-mono text-[0.55rem] text-muted-foreground/70">
              {formatDuration(s.loadSeconds)}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => onRemove(s.clientId)}
            aria-label={`Borrar serie ${i + 1}`}
            className="no-touch-delay grid size-8 shrink-0 place-items-center rounded text-muted-foreground/50 outline-none transition-colors duration-150 hover:text-danger focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Trash2 className="size-3.5" />
          </button>
        </li>
      ))}

      {/* Las series que faltan van con borde discontinuo: pendiente, no hecho. */}
      {Array.from({ length: pending }, (_, i) => (
        <li
          key={`pendiente-${i}`}
          className="flex items-center gap-3 rounded-md border border-dashed border-border px-3 py-2.5"
        >
          <span className="tabular w-5 shrink-0 font-mono text-[0.62rem] text-muted-foreground/40">
            {sets.length + i + 1}
          </span>
          <span className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground/40">
            pendiente
          </span>
        </li>
      ))}
    </ul>
  );
}

function formatWeight(weightKg: number, isBodyweight: boolean): string {
  if (isBodyweight && weightKg === 0) return "corporal";
  const formatted = String(Number(weightKg.toFixed(2))).replace(".", ",");
  return `${formatted} kg`;
}
