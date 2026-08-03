"use client";

import { useState, useTransition } from "react";
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  Minus,
  MoreHorizontal,
  NotebookPen,
  Plus,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { saveExerciseNotesAction } from "@/app/(app)/gimnasio/actions";
import type { PlannedExercise } from "@/db/gym-queries";
import { cn } from "@/rr-design/components/cn";

/**
 * Las decisiones que se toman de pie en el gimnasio: hoy una serie más, la
 * máquina ocupada, o este ejercicio mejor al final.
 *
 * Va detrás de un botón en vez de estar siempre a la vista porque durante una
 * serie solo importan dos números; y se abre como panel inferior a pantalla
 * completa, con objetivos grandes, porque se usa con una mano y sin gafas.
 */
export function ExerciseActions({
  plan,
  index,
  catalog,
  loggedSets,
  onAdjustSets,
  onMove,
  onReplace,
  onRemove,
  onNotesSaved,
}: {
  plan: PlannedExercise[];
  index: number;
  /** Catálogo completo, ya resuelto en el servidor para poder cambiar sin red. */
  catalog: PlannedExercise[];
  /** Series ya registradas de este ejercicio, para no dejar quitar de más. */
  loggedSets: number;
  onAdjustSets: (delta: number) => void;
  onMove: (delta: number) => void;
  onReplace: (exercise: PlannedExercise) => void;
  onRemove: () => void;
  /** Refresca la nota en el plan local, para verla sin recargar. */
  onNotesSaved: (notes: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [swapping, setSwapping] = useState(false);
  const current = plan[index];

  function close() {
    setOpen(false);
    setSwapping(false);
  }

  if (!current) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Opciones del ejercicio"
        className="no-touch-delay grid size-9 shrink-0 place-items-center rounded-md border border-border text-muted-foreground outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
      >
        <MoreHorizontal className="size-4" />
      </button>

      {open ? (
        <div className="fixed inset-0 z-[60] flex flex-col justify-end">
          <button
            aria-label="Cerrar"
            onClick={close}
            className="absolute inset-0 bg-bg/80 backdrop-blur-sm"
          />

          <div className="rise-in pb-safe-min relative flex max-h-[85dvh] flex-col rounded-t-xl border-t border-border bg-surface">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <span className="min-w-0">
                <span className="block truncate font-display text-xl leading-none">
                  {swapping ? "Cambiar ejercicio" : current.name}
                </span>
                <span className="mt-1 block font-mono text-[0.52rem] uppercase tracking-[0.2em] text-muted-foreground">
                  {swapping ? `sustituye a ${current.name}` : current.muscleGroup}
                </span>
              </span>
              <button
                type="button"
                onClick={close}
                aria-label="Cerrar"
                className="no-touch-delay grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent"
              >
                <X className="size-5" />
              </button>
            </div>

            {swapping ? (
              <ExercisePicker
                catalog={catalog.filter(
                  (c) => !plan.some((p) => p.exerciseId === c.exerciseId),
                )}
                onPick={(exercise) => {
                  onReplace(exercise);
                  close();
                }}
              />
            ) : (
              <div className="flex flex-col gap-2 overflow-y-auto p-4">
                {/* Series de hoy */}
                <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface-2 p-4">
                  <span className="min-w-0">
                    <span className="block font-mono text-[0.58rem] uppercase tracking-[0.2em] text-muted-foreground">
                      Series de hoy
                    </span>
                    <span className="tabular mt-1 block font-display text-3xl leading-none">
                      {current.targetSets}
                    </span>
                    {loggedSets > 0 ? (
                      <span className="mt-1 block font-editorial text-xs text-muted-foreground">
                        {loggedSets} ya registradas
                      </span>
                    ) : null}
                  </span>
                  <span className="flex shrink-0 gap-2">
                    <BigButton
                      onClick={() => onAdjustSets(-1)}
                      disabled={current.targetSets <= Math.max(1, loggedSets)}
                      label="Quitar una serie"
                    >
                      <Minus className="size-6" strokeWidth={2.5} />
                    </BigButton>
                    <BigButton onClick={() => onAdjustSets(1)} label="Añadir una serie">
                      <Plus className="size-6" strokeWidth={2.5} />
                    </BigButton>
                  </span>
                </div>

                {/* Orden */}
                <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface-2 p-4">
                  <span className="min-w-0">
                    <span className="block font-mono text-[0.58rem] uppercase tracking-[0.2em] text-muted-foreground">
                      Orden
                    </span>
                    <span className="mt-1 block font-editorial text-sm text-muted-foreground">
                      {index + 1} de {plan.length}
                    </span>
                  </span>
                  <span className="flex shrink-0 gap-2">
                    <BigButton
                      onClick={() => onMove(-1)}
                      disabled={index === 0}
                      label="Adelantar ejercicio"
                    >
                      <ChevronUp className="size-6" />
                    </BigButton>
                    <BigButton
                      onClick={() => onMove(1)}
                      disabled={index >= plan.length - 1}
                      label="Retrasar ejercicio"
                    >
                      <ChevronDown className="size-6" />
                    </BigButton>
                  </span>
                </div>

                <NotesEditor exercise={current} onSaved={onNotesSaved} />

                <RowButton
                  onClick={() => setSwapping(true)}
                  icon={<ArrowLeftRight className="size-5" />}
                  title="Cambiar por otro ejercicio"
                  hint="La máquina ocupada. Las series ya hechas se conservan."
                />

                {plan.length > 1 ? (
                  <RowButton
                    onClick={() => {
                      onRemove();
                      close();
                    }}
                    icon={<X className="size-5" />}
                    title="Quitar del plan de hoy"
                    hint="No borra las series que ya hayas registrado."
                    danger
                  />
                ) : null}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

/**
 * Notas de puesta a punto del ejercicio.
 *
 * Se guardan en el ejercicio, no en la sesión: la altura del banco y el agarre
 * son los mismos la semana que viene. Es lo primero que se olvida al volver
 * después de un parón, y lo que hace perder cinco minutos recolocando a ojo.
 *
 * Escribe contra el servidor (es un dato del catálogo, no de la sesión), así que
 * sin cobertura no se puede guardar y se dice claramente. Lo que sí funciona sin
 * red es **leerlas**: viajan con el plan.
 */
function NotesEditor({
  exercise,
  onSaved,
}: {
  exercise: PlannedExercise;
  onSaved: (notes: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(exercise.notes ?? "");
  const [pending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      const result = await saveExerciseNotesAction({
        exerciseId: exercise.exerciseId,
        notes: value,
      });
      if (result.ok) {
        onSaved(value.trim() || null);
        setEditing(false);
        toast.success("Nota guardada");
      } else {
        toast.error(result.error ?? "No se ha podido guardar.", {
          description: "Necesita conexión: es un dato del catálogo.",
        });
      }
    });
  }

  if (!editing) {
    return (
      <RowButton
        onClick={() => setEditing(true)}
        icon={<NotebookPen className="size-5" />}
        title={exercise.notes ? "Editar la nota" : "Añadir una nota"}
        hint={exercise.notes ?? "Altura del banco, agarre, número de la polea…"}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-accent/40 bg-surface-2 p-4">
      <span className="font-mono text-[0.55rem] uppercase tracking-[0.22em] text-muted-foreground">
        Puesta a punto
      </span>
      <textarea
        autoFocus
        rows={3}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={500}
        placeholder="Banco en el 4, agarre a la anchura de los hombros, polea en el 7…"
        className="w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none transition-colors duration-150 focus:border-accent"
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={save}
          disabled={pending}
          className="no-touch-delay inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md bg-primary font-mono text-[0.62rem] uppercase tracking-[0.2em] text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
          ) : null}
          Guardar
        </button>
        <button
          type="button"
          onClick={() => {
            setValue(exercise.notes ?? "");
            setEditing(false);
          }}
          className="no-touch-delay inline-flex h-11 items-center justify-center rounded-md border border-border px-4 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

function BigButton({
  onClick,
  disabled,
  label,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "no-touch-delay grid size-14 place-items-center rounded-md border border-border bg-surface text-foreground outline-none",
        "transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        "hover:border-accent/50 active:scale-95 focus-visible:ring-2 focus-visible:ring-accent",
        "disabled:pointer-events-none disabled:opacity-30",
        "motion-reduce:transition-none motion-reduce:active:scale-100",
      )}
    >
      {children}
    </button>
  );
}

function RowButton({
  onClick,
  icon,
  title,
  hint,
  danger,
}: {
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  hint: string;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "no-touch-delay flex items-center gap-4 rounded-lg border border-border bg-surface-2 p-4 text-left outline-none",
        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
        danger ? "hover:border-danger/50 hover:text-danger" : "hover:border-accent/50",
      )}
    >
      <span className="shrink-0">{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm text-foreground">{title}</span>
        <span className="mt-0.5 block font-editorial text-xs text-muted-foreground">
          {hint}
        </span>
      </span>
    </button>
  );
}

function ExercisePicker({
  catalog,
  onPick,
}: {
  catalog: PlannedExercise[];
  onPick: (exercise: PlannedExercise) => void;
}) {
  const [query, setQuery] = useState("");
  const needle = normalize(query);
  const matches = catalog.filter((e) =>
    normalize(`${e.name} ${e.muscleGroup} ${e.pattern}`).includes(needle),
  );

  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-border px-5 py-3">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar ejercicio…"
          className="h-11 w-full bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
        />
      </div>

      <div className="sidebar-scroll-hover min-h-0 flex-1 overflow-y-auto p-2">
        {matches.slice(0, 60).map((exercise) => (
          <button
            key={exercise.exerciseId}
            type="button"
            onClick={() => onPick(exercise)}
            className="no-touch-delay flex w-full items-center justify-between gap-3 rounded-md px-3 py-3 text-left outline-none transition-colors duration-150 hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="min-w-0">
              <span className="block truncate text-sm text-foreground">{exercise.name}</span>
              <span className="mt-0.5 block font-mono text-[0.5rem] uppercase tracking-[0.18em] text-muted-foreground">
                {exercise.muscleGroup}
                {exercise.lastDate ? ` · última vez ${exercise.lastDate}` : " · sin histórico"}
              </span>
            </span>
            {exercise.suggestedWeightKg != null ? (
              <span className="tabular shrink-0 font-mono text-[0.62rem] text-muted-foreground">
                {String(exercise.suggestedWeightKg).replace(".", ",")} kg
              </span>
            ) : null}
          </button>
        ))}
        {matches.length === 0 ? (
          <p className="px-3 py-10 text-center font-editorial text-sm text-muted-foreground">
            Ningún ejercicio coincide.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}
