"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ChevronsDown, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { updateWorkoutSetsAction } from "@/app/(app)/gimnasio/actions";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { formatDuration, type SetKind } from "@/lib/gym";
import { cn } from "@/rr-design/components/cn";

/**
 * Las series de una sesión terminada, en modo lectura o en modo corrección.
 *
 * El modo corrección existe por un fallo real de registro: una tarde iterando
 * sobre la misma pantalla deja todas las series colgando del primer ejercicio.
 * Eso no es un detalle cosmético — de ahí salen los récords, la progresión de
 * carga y el volumen por músculo—, y la alternativa sin editor es borrar la
 * sesión entera y perder también lo que sí se registró bien.
 *
 * Dos decisiones de diseño que vienen de ese caso:
 *
 * - **Se edita serie a serie, no por grupos.** El grupo es una vista: lo que
 *   existe en la base es una serie con su ejercicio. Editar el grupo obligaría a
 *   inventar reglas para cuando una serie del medio cambia de sitio.
 * - **"Hasta el final" es el atajo que hace el trabajo.** Repartir quince series
 *   entre seis ejercicios a mano son quince cambios; asignando de arriba abajo
 *   "de aquí en adelante", son seis. Es exactamente el gesto que pide el fallo
 *   que motivó la pantalla.
 *
 * El descanso y el tiempo bajo carga se enseñan pero no se tocan: son lo único
 * que el registro sí capturó bien, y a menudo el motivo de la sesión.
 */

export type EditableSet = {
  id: number;
  exerciseId: number | null;
  exercise: string;
  kind: SetKind;
  reps: number | null;
  weightKg: number | null;
  restSec: number | null;
  loadSeconds: number | null;
  isBodyweight: boolean;
  slug: string | null;
};

export type CatalogEntry = {
  id: number;
  name: string;
  muscleGroup: string;
};

type Row = {
  /** Estable entre renders: las filas nuevas todavía no tienen id. */
  key: string;
  id: number | null;
  exerciseId: number | null;
  exercise: string;
  kind: SetKind;
  /** Como texto: un número controlado reescribe los dígitos mientras se teclea. */
  reps: string;
  weight: string;
  restSec: number | null;
  loadSeconds: number | null;
};

const KINDS: { value: SetKind; label: string }[] = [
  { value: "calentamiento", label: "Calentamiento" },
  { value: "efectiva", label: "Efectiva" },
  { value: "fallo", label: "Al fallo" },
  { value: "dropset", label: "Dropset" },
];

export function WorkoutSets({
  workoutId,
  sets,
  catalog,
  editable,
}: {
  workoutId: number;
  sets: EditableSet[];
  catalog: CatalogEntry[];
  /** Una sesión en curso la manda el móvil entera: corregirla aquí no duraría. */
  editable: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [pending, startTransition] = useTransition();

  function open() {
    setRows(sets.map(toRow));
    setEditing(true);
  }

  function save() {
    startTransition(async () => {
      const result = await updateWorkoutSetsAction({
        workoutId,
        sets: rows.map((r) => ({
          id: r.id,
          exerciseId: r.exerciseId,
          kind: r.kind,
          reps: toNumber(r.reps),
          weightKg: toNumber(r.weight),
        })),
      });

      if (result.ok) {
        toast.success("Sesión corregida");
        setEditing(false);
        router.refresh();
      } else {
        toast.error(result.error ?? "No se han podido guardar los cambios.");
      }
    });
  }

  const patch = (key: string, next: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...next } : r)));

  /** Asigna un ejercicio desde una fila hasta el final. El atajo del reparto. */
  function applyDown(key: string, exerciseId: number) {
    const from = rows.findIndex((r) => r.key === key);
    if (from < 0) return;
    const name = catalog.find((c) => c.id === exerciseId)?.name ?? "";
    setRows((rs) =>
      rs.map((r, i) => (i >= from ? { ...r, exerciseId, exercise: name } : r)),
    );
  }

  function addRow() {
    const last = rows.at(-1);
    setRows((rs) => [
      ...rs,
      {
        key: `nueva-${crypto.randomUUID()}`,
        id: null,
        // Se hereda del final: una serie que se añade casi siempre continúa el
        // mismo ejercicio con el mismo peso.
        exerciseId: last?.exerciseId ?? catalog[0]?.id ?? null,
        exercise: last?.exercise ?? catalog[0]?.name ?? "",
        kind: last?.kind ?? "efectiva",
        reps: last?.reps ?? "",
        weight: last?.weight ?? "",
        restSec: null,
        loadSeconds: null,
      },
    ]);
  }

  if (!editing) {
    return (
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Eyebrow>Ejercicios · {groupSets(sets).length}</Eyebrow>
          {editable ? (
            <button
              type="button"
              onClick={open}
              className={cn(
                "inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5",
                "font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground outline-none",
                "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
                "hover:border-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent",
              )}
            >
              <Pencil className="size-3.5" />
              Corregir
            </button>
          ) : null}
        </div>

        <div className="flex flex-col gap-3">
          {groupSets(sets).map((group) => (
            <div
              key={`${group.exercise}-${group.sets[0].id}`}
              className="overflow-hidden rounded-lg border border-border bg-surface"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-2 px-4 py-2">
                {group.slug ? (
                  <Link
                    href={`/gimnasio/ejercicios/${group.slug}`}
                    className="truncate font-mono text-[0.62rem] uppercase tracking-[0.22em] text-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {group.exercise}
                  </Link>
                ) : (
                  <span className="truncate font-mono text-[0.62rem] uppercase tracking-[0.22em] text-muted-foreground">
                    {group.exercise}
                  </span>
                )}
                <span className="shrink-0 font-mono text-[0.55rem] uppercase tracking-[0.16em] text-muted-foreground">
                  {group.sets.filter((s) => s.kind !== "calentamiento").length} series
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 p-3">
                {group.sets.map((s) => (
                  <span
                    key={s.id}
                    title={
                      s.kind +
                      (s.loadSeconds ? ` · ${formatDuration(s.loadSeconds)} bajo carga` : "")
                    }
                    className={cn(
                      "tabular rounded border px-2.5 py-1.5 font-mono text-[0.65rem]",
                      s.kind === "calentamiento"
                        ? "border-dashed border-border text-muted-foreground/60"
                        : "border-border bg-surface-2 text-foreground",
                    )}
                  >
                    {s.reps ?? "—"} × {formatWeight(s)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Eyebrow tone="accent">Corrigiendo · {rows.length} series</Eyebrow>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditing(false)}
            disabled={pending}
            className={cn(
              "inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5",
              "font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground outline-none",
              "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
              "hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent",
            )}
          >
            <X className="size-3.5" />
            Cancelar
          </button>
          <button
            type="button"
            onClick={save}
            disabled={pending}
            className={cn(
              "inline-flex items-center gap-2 rounded-md bg-primary px-4 py-1.5 text-primary-foreground",
              "font-mono text-[0.55rem] uppercase tracking-[0.18em] shadow-accent outline-none",
              "transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] active:scale-[0.98]",
              "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
              "motion-reduce:transition-none motion-reduce:active:scale-100",
            )}
          >
            {pending ? (
              <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
            ) : null}
            Guardar
          </button>
        </div>
      </div>

      <p className="max-w-2xl font-editorial text-sm text-muted-foreground">
        Cambia el ejercicio, el tipo, las repeticiones o el peso de cada serie. La
        flecha doble asigna ese ejercicio de esa serie hasta el final, que es la
        forma rápida de repartir una tanda mal registrada. El descanso y el tiempo
        bajo carga se conservan intactos.
      </p>

      <ol className="flex flex-col gap-2">
        {rows.map((row, i) => (
          <li
            key={row.key}
            className={cn(
              "flex flex-col gap-2 rounded-lg border border-border bg-surface p-3",
              "sm:flex-row sm:items-center",
            )}
          >
            {/* `sm:contents` disuelve los dos grupos en pantalla ancha: en el
                móvil son dos líneas legibles, en escritorio una sola fila. */}
            <div className="flex items-center gap-2 sm:contents">
            <span className="tabular w-6 shrink-0 font-mono text-[0.55rem] uppercase tracking-[0.16em] text-muted-foreground/70">
              {String(i + 1).padStart(2, "0")}
            </span>

            <select
              aria-label={`Ejercicio de la serie ${i + 1}`}
              value={row.exerciseId ?? ""}
              onChange={(e) => {
                const id = Number(e.target.value);
                patch(row.key, {
                  exerciseId: id,
                  exercise: catalog.find((c) => c.id === id)?.name ?? "",
                });
              }}
              className={cn(
                "min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-2.5 py-2",
                "font-mono text-[0.66rem] uppercase tracking-[0.1em] text-foreground outline-none",
                "focus-visible:ring-2 focus-visible:ring-accent",
              )}
            >
              {row.exerciseId == null ? (
                // Serie heredada de un ejercicio archivado: se nombra en vez de
                // fingir que pertenece al primero de la lista.
                <option value="">{row.exercise || "Sin ejercicio"}</option>
              ) : null}
              {groupCatalog(catalog).map((g) => (
                <optgroup key={g.muscleGroup} label={g.muscleGroup}>
                  {g.items.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <button
              type="button"
              onClick={() => row.exerciseId != null && applyDown(row.key, row.exerciseId)}
              disabled={row.exerciseId == null || i === rows.length - 1}
              title="Asignar este ejercicio de aquí al final"
              aria-label={`Asignar el ejercicio de la serie ${i + 1} hasta el final`}
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-md border border-border",
                "text-muted-foreground outline-none transition-colors duration-150",
                "hover:border-accent/50 hover:text-foreground",
                "focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-30",
              )}
            >
              <ChevronsDown className="size-4" />
            </button>
            </div>

            <div className="flex items-center gap-2 sm:contents">
            <select
              aria-label={`Tipo de la serie ${i + 1}`}
              value={row.kind}
              onChange={(e) => patch(row.key, { kind: e.target.value as SetKind })}
              className={cn(
                "min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-2.5 py-2 sm:w-32 sm:flex-none",
                "font-mono text-[0.6rem] uppercase tracking-[0.1em] text-muted-foreground outline-none",
                "focus-visible:ring-2 focus-visible:ring-accent",
              )}
            >
              {KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>

            <Field
              label="reps"
              value={row.reps}
              onChange={(v) => patch(row.key, { reps: v })}
              step={1}
              className="w-20 shrink-0"
              ariaLabel={`Repeticiones de la serie ${i + 1}`}
            />
            <Field
              label="kg"
              value={row.weight}
              onChange={(v) => patch(row.key, { weight: v })}
              step={2.5}
              className="w-24 shrink-0"
              ariaLabel={`Peso de la serie ${i + 1}`}
            />

            {/* `ml-auto` en vez de crecer: si este bloque se reparte el ancho
                con el selector de tipo, en el móvil ese selector se queda en
                sesenta píxeles y no cabe ni "calentamiento". */}
            <div className="ml-auto flex shrink-0 items-center gap-3">
              {row.restSec != null || row.loadSeconds != null ? (
                <span className="tabular hidden font-mono text-[0.5rem] uppercase tracking-[0.14em] text-muted-foreground/60 lg:block">
                  {row.restSec != null ? `desc ${formatDuration(row.restSec)}` : null}
                  {row.restSec != null && row.loadSeconds != null ? " · " : null}
                  {row.loadSeconds != null ? `carga ${formatDuration(row.loadSeconds)}` : null}
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))}
                aria-label={`Borrar la serie ${i + 1}`}
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-md border border-border",
                  "text-muted-foreground/70 outline-none transition-colors duration-150",
                  "hover:border-danger/50 hover:text-danger focus-visible:ring-2 focus-visible:ring-accent",
                )}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
            </div>
          </li>
        ))}
      </ol>

      <div>
        <button
          type="button"
          onClick={addRow}
          disabled={catalog.length === 0}
          className={cn(
            "inline-flex items-center gap-2 rounded-md border border-dashed border-border px-3.5 py-2",
            "font-mono text-[0.58rem] uppercase tracking-[0.18em] text-muted-foreground outline-none",
            "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
            "hover:border-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent",
          )}
        >
          <Plus className="size-3.5" />
          Añadir serie
        </button>
      </div>
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  step,
  ariaLabel,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  step: number;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "flex items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2",
        "focus-within:border-accent/60",
        className,
      )}
    >
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step={step}
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "tabular w-full min-w-0 bg-transparent py-2 text-right font-display text-lg leading-none",
          "text-foreground outline-none",
          "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none",
        )}
      />
      <span className="shrink-0 font-mono text-[0.5rem] uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </span>
    </label>
  );
}

/* ── Piezas puras ─────────────────────────────────────────────────────────── */

/** Agrupa series consecutivas del mismo ejercicio, conservando el orden real. */
export function groupSets(sets: EditableSet[]) {
  const groups: { exercise: string; slug: string | null; sets: EditableSet[] }[] = [];
  for (const set of sets) {
    const last = groups.at(-1);
    if (last && last.exercise === set.exercise) last.sets.push(set);
    else groups.push({ exercise: set.exercise, slug: set.slug, sets: [set] });
  }
  return groups;
}

function groupCatalog(catalog: CatalogEntry[]) {
  const groups: { muscleGroup: string; items: CatalogEntry[] }[] = [];
  for (const e of catalog) {
    const last = groups.at(-1);
    if (last && last.muscleGroup === e.muscleGroup) last.items.push(e);
    else groups.push({ muscleGroup: e.muscleGroup, items: [e] });
  }
  return groups;
}

function toRow(s: EditableSet): Row {
  return {
    key: `s${s.id}`,
    id: s.id,
    exerciseId: s.exerciseId,
    exercise: s.exercise,
    kind: s.kind,
    reps: s.reps == null ? "" : String(s.reps),
    weight: s.weightKg == null ? "" : String(s.weightKg),
    restSec: s.restSec,
    loadSeconds: s.loadSeconds,
  };
}

function toNumber(value: string): number | null {
  const trimmed = value.trim().replace(",", ".");
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function formatWeight(s: EditableSet): string {
  if (s.isBodyweight && (s.weightKg ?? 0) === 0) return "corporal";
  return `${String(Number((s.weightKg ?? 0).toFixed(2))).replace(".", ",")} kg`;
}
