"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { EntryBody } from "@/components/diario/EntryBody";
import { EntryComposer } from "@/components/diario/EntryComposer";
import {
  kindMeta,
  MOOD_CLASS,
  MOOD_LABEL,
  type ModuleOption,
  verdictMeta,
} from "@/components/diario/kinds";
import { modStyle } from "@/components/patterns/module";
import type { JournalEntry } from "@/db/journal-queries";
import { cn } from "@/rr-design/components/cn";

/**
 * Una entrada leída, que se convierte en la caja de escribir al pulsar el lápiz.
 *
 * Editar en el sitio y no en otra pantalla: releer y corregir son el mismo gesto
 * —«esto no fue exactamente así»— y mandarte a otra URL para eso rompe el hilo.
 */
export function EntryCard({
  entry,
  today,
  modules,
  showDate = false,
}: {
  entry: JournalEntry;
  today: string;
  modules: ModuleOption[];
  showDate?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const kind = kindMeta(entry.kind);
  const verdict = verdictMeta(entry.verdict);
  const mod = modules.find((m) => m.href === entry.module);

  if (editing) {
    return (
      <EntryComposer
        today={today}
        modules={modules}
        entry={entry}
        onDone={() => setEditing(false)}
      />
    );
  }

  return (
    <article
      // El raíl toma el tono del módulo de la entrada; sin módulo, el borde de
      // siempre. Un tono por fila y nunca dos.
      style={mod ? modStyle(mod.colorVar) : undefined}
      className={cn(
        "group relative border-l pl-4 sm:pl-5",
        entry.module ? "border-mod" : "border-border",
      )}
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
          className={cn(
            "font-mono text-[0.55rem] uppercase tracking-[0.2em]",
            kind.className,
          )}
        >
          {kind.label}
        </span>

        {showDate ? (
          <span className="tabular font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground/70">
            {entry.date}
          </span>
        ) : null}

        {mod ? (
          <Link
            href={mod.href}
            className="text-mod font-mono text-[0.55rem] uppercase tracking-[0.18em] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent"
          >
            {mod.label}
          </Link>
        ) : null}

        {entry.mood != null ? (
          <span
            aria-label={MOOD_LABEL[entry.mood - 1]}
            title={MOOD_LABEL[entry.mood - 1]}
            className={cn(
              "inline-block size-2 rounded-full",
              MOOD_CLASS[entry.mood - 1],
            )}
          />
        ) : null}

        {verdict ? (
          <span
            className={cn(
              "rounded-sm border border-current/30 px-1.5 py-px font-mono text-[0.5rem] uppercase tracking-[0.14em]",
              verdict.className,
            )}
          >
            {verdict.label}
          </span>
        ) : null}

        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label={`Editar «${entry.title}»`}
          className={cn(
            "ml-auto grid size-7 place-items-center rounded-md text-muted-foreground/0 outline-none",
            "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
            // Aparece al pasar por encima, pero en el móvil no hay «encima»: ahí
            // se queda visible siempre.
            "group-hover:text-muted-foreground hover:text-foreground",
            "focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-accent",
            "max-sm:text-muted-foreground/60",
          )}
        >
          <Pencil className="size-3.5" />
        </button>
      </div>

      <h3 className="mt-1.5 font-display text-2xl leading-tight">
        {entry.title}
      </h3>

      {entry.body ? <EntryBody className="mt-2">{entry.body}</EntryBody> : null}

      {entry.outcome ? (
        <div className="mt-3 rounded-md border border-dashed border-border bg-surface-2/50 p-3">
          <span className="font-mono text-[0.5rem] uppercase tracking-[0.18em] text-muted-foreground">
            Cómo salió
          </span>
          <EntryBody className="mt-1.5">{entry.outcome}</EntryBody>
        </div>
      ) : null}
    </article>
  );
}
