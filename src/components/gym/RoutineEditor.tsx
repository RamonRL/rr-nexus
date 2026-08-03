"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { archiveRoutineAction, saveRoutineAction } from "@/app/(app)/gimnasio/actions";
import type { ExerciseRow, RoutineWithExercises } from "@/db/gym-queries";
import { cn } from "@/rr-design/components/cn";

type Draft = {
  exerciseId: number;
  name: string;
  muscleGroup: string;
  targetSets: number;
  targetRepsMin: number;
  targetRepsMax: number;
};

/**
 * Editor de una rutina.
 *
 * Trabaja sobre una copia local y solo escribe al pulsar guardar: reordenar
 * ejercicios con una petición por movimiento sería lento y dejaría la rutina en
 * estados intermedios raros si algo fallara a mitad.
 */
export function RoutineEditor({
  routine,
  catalog,
}: {
  /** `null` para crear una rutina nueva. */
  routine: RoutineWithExercises | null;
  catalog: ExerciseRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(routine?.name ?? "");
  const [notes, setNotes] = useState(routine?.notes ?? "");
  const [items, setItems] = useState<Draft[]>(
    () =>
      routine?.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        name: e.name,
        muscleGroup: e.muscleGroup,
        targetSets: e.targetSets,
        targetRepsMin: e.targetRepsMin,
        targetRepsMax: e.targetRepsMax,
      })) ?? [],
  );
  const [adding, setAdding] = useState(false);

  const move = (index: number, delta: number) => {
    const next = [...items];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setItems(next);
  };

  const patch = (index: number, changes: Partial<Draft>) => {
    setItems(items.map((it, i) => (i === index ? { ...it, ...changes } : it)));
  };

  function save() {
    if (!name.trim()) {
      toast.error("La rutina necesita un nombre.");
      return;
    }
    startTransition(async () => {
      const result = await saveRoutineAction({
        id: routine?.id ?? null,
        name: name.trim(),
        notes: notes.trim() || null,
        exercises: items.map((i) => ({
          exerciseId: i.exerciseId,
          targetSets: i.targetSets,
          targetRepsMin: i.targetRepsMin,
          targetRepsMax: i.targetRepsMax,
        })),
      });
      if (result.ok) {
        toast.success(routine ? "Rutina actualizada" : "Rutina creada");
        router.push("/gimnasio/rutinas");
        router.refresh();
      } else {
        toast.error(result.error ?? "No se ha podido guardar.");
      }
    });
  }

  function archive() {
    if (!routine) return;
    startTransition(async () => {
      const result = await archiveRoutineAction({ id: routine.id });
      if (result.ok) {
        toast.success("Rutina archivada");
        router.push("/gimnasio/rutinas");
        router.refresh();
      } else {
        toast.error(result.error ?? "No se ha podido archivar.");
      }
    });
  }

  const used = new Set(items.map((i) => i.exerciseId));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[0.55rem] uppercase tracking-[0.28em] text-muted-foreground">
            Nombre
          </span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Empuje"
            className="h-11 rounded-md border border-border bg-surface-2 px-3 font-display text-xl text-foreground outline-none transition-colors duration-150 focus:border-accent"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[0.55rem] uppercase tracking-[0.28em] text-muted-foreground">
            Nota
          </span>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Para qué sirve esta rutina"
            className="h-10 rounded-md border border-border bg-surface-2 px-3 text-sm text-foreground outline-none transition-colors duration-150 focus:border-accent"
          />
        </label>
      </div>

      <div className="flex flex-col gap-2">
        {items.map((item, index) => (
          <div
            key={item.exerciseId}
            className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-lg border border-border bg-surface p-3"
          >
            <div className="flex flex-col gap-0.5">
              <button
                type="button"
                onClick={() => move(index, -1)}
                disabled={index === 0}
                aria-label={`Subir ${item.name}`}
                className="grid size-6 place-items-center rounded text-muted-foreground outline-none transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-25"
              >
                <ChevronUp className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => move(index, 1)}
                disabled={index === items.length - 1}
                aria-label={`Bajar ${item.name}`}
                className="grid size-6 place-items-center rounded text-muted-foreground outline-none transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-25"
              >
                <ChevronDown className="size-3.5" />
              </button>
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm text-foreground">{item.name}</p>
              <p className="font-mono text-[0.5rem] uppercase tracking-[0.2em] text-muted-foreground/70">
                {item.muscleGroup}
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                <NumberField
                  label="Series"
                  value={item.targetSets}
                  min={1}
                  max={20}
                  onChange={(v) => patch(index, { targetSets: v })}
                />
                <NumberField
                  label="Reps mín."
                  value={item.targetRepsMin}
                  min={1}
                  max={100}
                  onChange={(v) => patch(index, { targetRepsMin: v })}
                />
                <NumberField
                  label="Reps máx."
                  value={item.targetRepsMax}
                  min={1}
                  max={100}
                  onChange={(v) => patch(index, { targetRepsMax: v })}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setItems(items.filter((_, i) => i !== index))}
              aria-label={`Quitar ${item.name}`}
              className="grid size-9 place-items-center self-start rounded text-muted-foreground/50 outline-none transition-colors duration-150 hover:text-danger focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}

        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center font-editorial text-sm text-muted-foreground">
            Todavía no hay ejercicios. Añade el primero abajo.
          </p>
        ) : null}
      </div>

      {adding ? (
        <ExercisePicker
          catalog={catalog.filter((e) => !used.has(e.id))}
          onPick={(exercise) => {
            setItems([
              ...items,
              {
                exerciseId: exercise.id,
                name: exercise.name,
                muscleGroup: exercise.muscleGroup,
                targetSets: 3,
                targetRepsMin: 8,
                targetRepsMax: 12,
              },
            ]);
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-dashed border-border px-4 py-3 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-muted-foreground outline-none transition-colors duration-150 hover:border-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Plus className="size-4" />
          Añadir ejercicio
        </button>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
        <button
          type="button"
          onClick={save}
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-primary-foreground shadow-accent outline-none transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:-translate-y-px focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60 motion-reduce:transition-none"
        >
          {pending ? (
            <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
          ) : (
            <Save className="size-3.5" />
          )}
          Guardar
        </button>

        {routine ? (
          <button
            type="button"
            onClick={archive}
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2.5 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-muted-foreground outline-none transition-colors duration-150 hover:border-danger/50 hover:text-danger focus-visible:ring-2 focus-visible:ring-accent"
          >
            Archivar
          </button>
        ) : null}
      </div>
    </div>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="font-mono text-[0.5rem] uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </span>
      <input
        type="number"
        inputMode="numeric"
        value={value}
        min={min}
        max={max}
        onChange={(e) => {
          const parsed = Number.parseInt(e.target.value, 10);
          if (Number.isFinite(parsed)) onChange(Math.min(max, Math.max(min, parsed)));
        }}
        className="tabular h-8 w-14 rounded border border-border bg-surface-2 px-2 text-center font-mono text-xs text-foreground outline-none transition-colors duration-150 focus:border-accent"
      />
    </label>
  );
}

function ExercisePicker({
  catalog,
  onPick,
  onCancel,
}: {
  catalog: ExerciseRow[];
  onPick: (exercise: ExerciseRow) => void;
  onCancel: () => void;
}) {
  const [query, setQuery] = useState("");
  const normalized = query
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

  const matches = catalog.filter((e) => {
    const haystack = `${e.name} ${e.muscleGroup} ${e.equipment}`
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "");
    return haystack.includes(normalized);
  });

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-accent/40 bg-surface p-3">
      <input
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Buscar ejercicio…"
        className="h-10 rounded-md border border-border bg-surface-2 px-3 text-sm text-foreground outline-none transition-colors duration-150 focus:border-accent"
      />

      <div className="sidebar-scroll-hover flex max-h-64 flex-col overflow-y-auto">
        {matches.slice(0, 40).map((exercise) => (
          <button
            key={exercise.id}
            type="button"
            onClick={() => onPick(exercise)}
            className="flex items-center justify-between gap-3 rounded px-3 py-2 text-left outline-none transition-colors duration-150 hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="min-w-0 truncate text-sm text-foreground">{exercise.name}</span>
            <span className="shrink-0 font-mono text-[0.5rem] uppercase tracking-[0.18em] text-muted-foreground">
              {exercise.muscleGroup}
            </span>
          </button>
        ))}
        {matches.length === 0 ? (
          <p className="px-3 py-6 text-center font-editorial text-sm text-muted-foreground">
            Ningún ejercicio coincide.
          </p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onCancel}
        className={cn(
          "self-start rounded px-3 py-1.5 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground outline-none",
          "transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent",
        )}
      >
        Cancelar
      </button>
    </div>
  );
}
