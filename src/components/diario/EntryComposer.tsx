"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteEntryAction, saveEntryAction } from "@/app/(app)/diario/actions";
import {
  KINDS,
  MOOD_CLASS,
  MOOD_LABEL,
  type ModuleOption,
} from "@/components/diario/kinds";
import type { JournalEntry } from "@/db/journal-queries";
import type { JournalKind } from "@/lib/journal";
import { cn } from "@/rr-design/components/cn";

/**
 * La caja de escribir.
 *
 * Toda la sección se sostiene sobre esta pieza: si escribir cuesta más de veinte
 * segundos no se escribe, y un diario que no se escribe no tiene lectura que
 * mejorar. De ahí las tres decisiones:
 *
 * - **Sin autoguardado.** Guardar a medias llena el diario de basura. Se guarda
 *   con ⌘↵ o con el botón, y hasta entonces no existe.
 * - **El tipo primero, el resto opcional.** Módulo, ánimo y fecha de revisión
 *   están ahí pero no se piden: pedirlos siempre convierte la caja en un
 *   formulario, y un formulario no se rellena a diario.
 * - **El mismo componente crea y edita.** Un editor aparte sería este código
 *   otra vez con otro título.
 */
export function EntryComposer({
  today,
  modules,
  entry,
  onDone,
}: {
  /** Se recibe ya calculado: leer el reloj dentro del render es impuro. */
  today: string;
  /** Para etiquetar la entrada con el módulo del que habla. */
  modules: ModuleOption[];
  /** Presente al editar. */
  entry?: JournalEntry;
  onDone?: () => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [deleting, startDeleting] = useTransition();
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const [kind, setKind] = useState<JournalKind>(
    (entry?.kind as JournalKind) ?? "nota",
  );
  const [title, setTitle] = useState(entry?.title ?? "");
  const [body, setBody] = useState(entry?.body ?? "");
  const [module, setModule] = useState(entry?.module ?? "");
  const [mood, setMood] = useState<number | null>(entry?.mood ?? null);
  const [date, setDate] = useState(entry?.date ?? today);
  const [reviewIn, setReviewIn] = useState(
    entry?.reviewAt != null ? String(daysFromNow(entry.reviewAt)) : "30",
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  // ⌘K trae aquí con `?escribir=1`, y solo entonces se enfoca. Enfocar en cada
  // visita abriría el teclado del móvil cada vez que entras solo a leer.
  const shouldFocus = entry == null && params.get("escribir") === "1";

  function save() {
    if (title.trim() === "") {
      toast.error("Ponle un título, aunque sea corto.");
      return;
    }

    startTransition(async () => {
      const result = await saveEntryAction({
        id: entry?.id ?? null,
        date,
        kind,
        title,
        body: body.trim() || null,
        module: module || null,
        mood,
        reviewAt:
          kind === "decision" && reviewIn !== ""
            ? inDays(Number(reviewIn))
            : null,
      });

      if (!result.ok) {
        toast.error(result.error ?? "No se ha podido guardar.");
        return;
      }

      toast.success(entry ? "Entrada actualizada" : "Anotado");
      if (!entry) {
        setTitle("");
        setBody("");
        setMood(null);
        setModule("");
      }
      onDone?.();
      router.refresh();
    });
  }

  function remove() {
    if (!entry) return;
    // Dos toques en vez de un modal, como en el resto de la app.
    if (!confirmDelete) {
      setConfirmDelete(true);
      window.setTimeout(() => setConfirmDelete(false), 6000);
      return;
    }
    startDeleting(async () => {
      const result = await deleteEntryAction({ id: entry.id });
      if (!result.ok) {
        toast.error(result.error ?? "No se ha podido borrar.");
        return;
      }
      toast.success("Entrada borrada");
      onDone?.();
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap gap-1.5">
        {KINDS.map((k) => (
          <button
            key={k.value}
            type="button"
            onClick={() => setKind(k.value)}
            aria-pressed={kind === k.value}
            className={cn(
              "rounded-full border px-3 py-1.5 font-mono text-[0.55rem] uppercase tracking-[0.16em] outline-none",
              "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
              "focus-visible:ring-2 focus-visible:ring-accent",
              kind === k.value
                ? cn("border-accent/60 bg-accent/10", k.className)
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {k.label}
          </button>
        ))}
      </div>

      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="En una línea"
        maxLength={160}
        autoFocus={shouldFocus}
        onKeyDown={(e) => {
          // Enter en el título baja al cuerpo en vez de guardar: casi nadie
          // quiere una entrada de una sola línea sin decir por qué.
          if (e.key === "Enter") {
            e.preventDefault();
            bodyRef.current?.focus();
          }
        }}
        className={cn(
          "w-full bg-transparent font-display text-2xl leading-tight text-foreground outline-none",
          "placeholder:text-muted-foreground/40",
        )}
      />

      <textarea
        ref={bodyRef}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Lo que quieras recordar dentro de un año. Acepta markdown."
        rows={entry ? 6 : 4}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            save();
          }
        }}
        className={cn(
          "w-full resize-y rounded-md border border-border bg-surface-2 px-3 py-2.5",
          "font-editorial text-sm leading-relaxed text-foreground outline-none",
          "placeholder:text-muted-foreground/50 focus:border-accent/60",
        )}
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <label className="flex items-center gap-2">
          <span className="font-mono text-[0.5rem] uppercase tracking-[0.16em] text-muted-foreground">
            Módulo
          </span>
          <select
            value={module}
            onChange={(e) => setModule(e.target.value)}
            className={cn(
              "rounded-md border border-border bg-surface-2 px-2 py-1.5 outline-none",
              "font-mono text-[0.6rem] uppercase tracking-[0.1em] text-foreground",
              "focus-visible:ring-2 focus-visible:ring-accent",
            )}
          >
            <option value="">ninguno</option>
            {modules.map((m) => (
              <option key={m.href} value={m.href}>
                {m.label}
              </option>
            ))}
          </select>
        </label>

        {/* El ánimo se quita volviendo a pulsarlo: un dato opcional que no se
            puede dejar en blanco deja de ser opcional. */}
        <span className="flex items-center gap-2">
          <span className="font-mono text-[0.5rem] uppercase tracking-[0.16em] text-muted-foreground">
            Ánimo
          </span>
          <span className="flex items-center gap-1">
            {MOOD_CLASS.map((cls, i) => (
              <button
                key={cls}
                type="button"
                onClick={() => setMood(mood === i + 1 ? null : i + 1)}
                aria-pressed={mood === i + 1}
                aria-label={MOOD_LABEL[i]}
                title={MOOD_LABEL[i]}
                className={cn(
                  "size-6 rounded-full border outline-none transition-transform duration-150",
                  "ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
                  "motion-reduce:transition-none",
                  mood === i + 1
                    ? cn("scale-110 border-transparent", cls)
                    : "border-border hover:border-accent/50",
                )}
              />
            ))}
          </span>
        </span>

        <label className="flex items-center gap-2">
          <span className="font-mono text-[0.5rem] uppercase tracking-[0.16em] text-muted-foreground">
            Fecha
          </span>
          {/* Nativo: un calendario propio serían doscientas líneas para lo que el
              sistema ya hace mejor, traducido y accesible. */}
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-md border border-border bg-surface-2 px-2 py-1.5 font-mono text-[0.6rem] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </label>

        {kind === "decision" ? (
          <label className="flex items-center gap-2">
            <span className="font-mono text-[0.5rem] uppercase tracking-[0.16em] text-muted-foreground">
              Revisar en
            </span>
            <select
              value={reviewIn}
              onChange={(e) => setReviewIn(e.target.value)}
              className="rounded-md border border-border bg-surface-2 px-2 py-1.5 font-mono text-[0.6rem] uppercase tracking-[0.1em] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <option value="7">1 semana</option>
              <option value="30">1 mes</option>
              <option value="90">3 meses</option>
              <option value="180">6 meses</option>
              <option value="365">1 año</option>
              <option value="">sin revisión</option>
            </select>
          </label>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
        <span className="hidden font-mono text-[0.5rem] uppercase tracking-[0.14em] text-muted-foreground/60 sm:block">
          ⌘↵ para guardar
        </span>

        <span className="flex flex-1 items-center justify-end gap-2">
          {entry ? (
            <button
              type="button"
              onClick={remove}
              disabled={deleting}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-3 py-2 outline-none",
                "font-mono text-[0.55rem] uppercase tracking-[0.16em]",
                "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
                "focus-visible:ring-2 focus-visible:ring-accent",
                confirmDelete
                  ? "border-danger bg-danger/10 text-danger"
                  : "border-border text-muted-foreground/70 hover:border-danger/50 hover:text-danger",
              )}
            >
              {deleting ? (
                <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
              ) : (
                <Trash2 className="size-3.5" />
              )}
              {confirmDelete ? "¿Seguro?" : "Borrar"}
            </button>
          ) : null}

          {onDone ? (
            <button
              type="button"
              onClick={onDone}
              className="rounded-md border border-border px-3 py-2 font-mono text-[0.55rem] uppercase tracking-[0.16em] text-muted-foreground outline-none transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
            >
              Cancelar
            </button>
          ) : null}

          <button
            type="button"
            onClick={save}
            disabled={pending}
            className={cn(
              "inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-primary-foreground",
              "font-mono text-[0.58rem] uppercase tracking-[0.18em] shadow-accent outline-none",
              "transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] active:scale-[0.98]",
              "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
              "motion-reduce:transition-none motion-reduce:active:scale-100",
            )}
          >
            {pending ? (
              <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
            ) : (
              <Check className="size-3.5" strokeWidth={3} />
            )}
            {entry ? "Guardar" : "Anotar"}
          </button>
        </span>
      </div>
    </div>
  );
}

/** Epoch de dentro de `days` días, a mediodía para no rozar el cambio de hora. */
function inDays(days: number): number {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(12, 0, 0, 0);
  return Math.floor(d.getTime() / 1000);
}

function daysFromNow(epochSec: number): number {
  return Math.max(0, Math.round((epochSec * 1000 - Date.now()) / 86_400_000));
}
