"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlarmClock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { closeDecisionAction } from "@/app/(app)/diario/actions";
import { EntryBody } from "@/components/diario/EntryBody";
import { type ModuleOption, VERDICTS } from "@/components/diario/kinds";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { JournalEntry } from "@/db/journal-queries";
import { type DecisionState, decisionState, type Verdict } from "@/lib/journal";
import { cn } from "@/rr-design/components/cn";

/**
 * La cola de decisiones pendientes de revisar.
 *
 * Es lo que separa un diario de un instrumento: anotar qué decidiste no sirve de
 * nada si nadie vuelve a mirarlo. Aquí se vuelve, se escribe cómo salió y se
 * dice si acertaste — y de ahí sale un marcador de calibración que ninguna app
 * de notas puede darte.
 *
 * Las vencidas van primero y en rojo, porque una revisión que se pospone sola
 * deja de existir.
 */
const STATE_META: Record<DecisionState, { label: string; className: string }> =
  {
    vencida: { label: "Toca revisarla", className: "text-danger" },
    "vence-hoy": { label: "Hoy", className: "text-warning" },
    abierta: { label: "En marcha", className: "text-muted-foreground" },
    cerrada: { label: "Cerrada", className: "text-muted-foreground/60" },
  };

export function DecisionQueue({
  decisions,
  nowSec,
  dayEndSec,
  modules,
}: {
  decisions: JournalEntry[];
  /** Del servidor: el reloj no se lee dentro del render. */
  nowSec: number;
  dayEndSec: number;
  modules: ModuleOption[];
}) {
  const router = useRouter();
  const [closing, setClosing] = useState<JournalEntry | null>(null);
  const [outcome, setOutcome] = useState("");
  const [verdict, setVerdict] = useState<Verdict>("acertada");
  const [pending, startTransition] = useTransition();

  function open(entry: JournalEntry) {
    setClosing(entry);
    setOutcome("");
    setVerdict("acertada");
  }

  function close() {
    if (!closing) return;
    startTransition(async () => {
      const result = await closeDecisionAction({
        id: closing.id,
        verdict,
        outcome: outcome.trim() || null,
      });
      if (!result.ok) {
        toast.error(result.error ?? "No se ha podido cerrar.");
        return;
      }
      toast.success("Decisión cerrada");
      setClosing(null);
      router.refresh();
    });
  }

  return (
    <>
      <div className="flex flex-col gap-3">
        {decisions.map((entry) => {
          const state = decisionState(entry, nowSec, dayEndSec);
          const meta = STATE_META[state];
          const mod = modules.find((m) => m.href === entry.module);
          return (
            <article
              key={entry.id}
              className={cn(
                "rounded-lg border bg-surface p-4",
                state === "vencida" ? "border-danger/40" : "border-border",
              )}
            >
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span
                  className={cn(
                    "font-mono text-[0.55rem] uppercase tracking-[0.2em]",
                    meta.className,
                  )}
                >
                  {meta.label}
                </span>
                <span className="tabular font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground/70">
                  decidida el {entry.date}
                </span>
                {entry.reviewAt != null ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground/70">
                    <AlarmClock className="size-3" />
                    revisar {reviewLabel(entry.reviewAt, nowSec)}
                  </span>
                ) : null}
                {mod ? (
                  <span className="font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground/70">
                    {mod.label}
                  </span>
                ) : null}
              </div>

              <h3 className="mt-1.5 font-display text-xl leading-tight">
                {entry.title}
              </h3>
              {entry.body ? (
                <EntryBody className="mt-2">{entry.body}</EntryBody>
              ) : null}

              <button
                type="button"
                onClick={() => open(entry)}
                className={cn(
                  "mt-3 inline-flex items-center gap-2 rounded-md border px-3 py-2 outline-none",
                  "font-mono text-[0.55rem] uppercase tracking-[0.16em]",
                  "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
                  "focus-visible:ring-2 focus-visible:ring-accent",
                  state === "vencida"
                    ? "border-danger/50 text-danger hover:bg-danger/10"
                    : "border-border text-muted-foreground hover:border-accent/50 hover:text-foreground",
                )}
              >
                Cerrarla
              </button>
            </article>
          );
        })}
      </div>

      <Dialog
        open={closing != null}
        onOpenChange={(v) => !v && setClosing(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{closing?.title}</DialogTitle>
            <DialogDescription className="font-editorial text-sm text-muted-foreground">
              La decidiste el {closing?.date}. ¿Cómo ha salido?
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <textarea
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              rows={5}
              autoFocus
              placeholder="Qué pasó de verdad, y qué sabes ahora que no sabías entonces."
              className={cn(
                "w-full resize-y rounded-md border border-border bg-surface-2 px-3 py-2.5",
                "font-editorial text-sm leading-relaxed text-foreground outline-none",
                "placeholder:text-muted-foreground/50 focus:border-accent/60",
              )}
            />

            <div className="flex flex-wrap gap-1.5">
              {VERDICTS.map((v) => (
                <button
                  key={v.value}
                  type="button"
                  onClick={() => setVerdict(v.value)}
                  aria-pressed={verdict === v.value}
                  className={cn(
                    "rounded-full border px-3 py-1.5 font-mono text-[0.55rem] uppercase tracking-[0.16em] outline-none",
                    "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
                    "focus-visible:ring-2 focus-visible:ring-accent",
                    verdict === v.value
                      ? cn("border-accent/60 bg-accent/10", v.className)
                      : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {v.label}
                </button>
              ))}
            </div>

            {/* «Sin datos» no cuenta para el acierto: admitir que no se sabe no
                puede penalizar igual que haberse equivocado. */}
            <p className="font-editorial text-xs text-muted-foreground">
              «Sin datos» no cuenta en el porcentaje de acierto.
            </p>

            <button
              type="button"
              onClick={close}
              disabled={pending}
              className={cn(
                "inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5",
                "font-mono text-[0.58rem] uppercase tracking-[0.18em] text-primary-foreground",
                "shadow-accent outline-none transition-transform duration-150",
                "ease-[cubic-bezier(0.2,0.8,0.2,1)] active:scale-[0.98]",
                "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
                "motion-reduce:transition-none motion-reduce:active:scale-100",
              )}
            >
              {pending ? (
                <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
              ) : null}
              Cerrar la decisión
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** «hace 3 días» / «en 2 semanas», que es como se piensa en un plazo. */
function reviewLabel(reviewAt: number, nowSec: number): string {
  const days = Math.round((reviewAt - nowSec) / 86_400);
  if (days === 0) return "hoy";
  const abs = Math.abs(days);
  const unit =
    abs < 14
      ? `${abs} ${abs === 1 ? "día" : "días"}`
      : `${Math.round(abs / 7)} semanas`;
  return days < 0 ? `hace ${unit}` : `en ${unit}`;
}
