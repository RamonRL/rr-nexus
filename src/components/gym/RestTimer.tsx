"use client";

import { useEffect, useRef } from "react";
import { Plus, SkipForward } from "lucide-react";
import { playRestFinished } from "@/lib/beep";
import { formatDuration } from "@/lib/gym";
import { useCountdown } from "@/lib/use-elapsed";
import { cn } from "@/rr-design/components/cn";

/**
 * La cuenta atrás del descanso.
 *
 * El valor sale siempre de la diferencia contra el instante de arranque, nunca de
 * contar ticks, porque iOS suspende la app entera al pasarla a segundo plano. Si
 * el descanso vence mientras la pantalla está apagada, al volver **no se reanuda
 * una cuenta falsa**: se dice cuánto hace que terminó.
 *
 * El anillo se anima con `stroke-dashoffset`, que no es una propiedad de layout
 * — animar `width` o `height` está prohibido por doctrine/04-motion.md.
 */
export function RestTimer({
  startedAtMs,
  durationSec,
  onAdd,
  onSkip,
}: {
  startedAtMs: number;
  durationSec: number;
  onAdd: (seconds: number) => void;
  onSkip: () => void;
}) {
  const { remaining, overdue, done, progress } = useCountdown(startedAtMs, durationSec);

  // El pitido suena una sola vez por descanso, aunque el componente redibuje.
  const beepedFor = useRef<number | null>(null);
  useEffect(() => {
    if (!done) return;
    if (beepedFor.current === startedAtMs) return;
    beepedFor.current = startedAtMs;
    // Si el descanso venció con la app en segundo plano, no tiene sentido pitar
    // al volver: el aviso llega tarde y solo confunde.
    if (overdue <= 2) playRestFinished();
  }, [done, overdue, startedAtMs]);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="flex items-center gap-5">
      <div className="relative grid size-[5.5rem] shrink-0 place-items-center">
        <svg viewBox="0 0 80 80" className="absolute inset-0 -rotate-90">
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            strokeWidth="4"
            className="stroke-surface-3"
          />
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
            className={cn(
              "transition-[stroke-dashoffset] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none",
              done ? "stroke-success" : "stroke-accent",
            )}
          />
        </svg>
        <span
          className={cn(
            "tabular relative font-display text-2xl leading-none",
            done ? "text-success" : "text-foreground",
          )}
        >
          {done ? "0:00" : formatDuration(remaining)}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="font-mono text-[0.55rem] uppercase tracking-[0.28em] text-muted-foreground">
          {done ? "Descanso terminado" : "Descanso"}
        </p>
        <p className="mt-1 font-editorial text-sm text-muted-foreground">
          {done ? (
            overdue > 3 ? (
              <>
                Terminó hace{" "}
                {/* .tabular porque este número también avanza cada segundo: sin
                    él los dígitos bailan al cambiar de ancho. */}
                <strong className="tabular font-semibold text-foreground">
                  {formatDuration(overdue)}
                </strong>
                .
              </>
            ) : (
              "A por la siguiente."
            )
          ) : (
            <>de {formatDuration(durationSec)}</>
          )}
        </p>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => onAdd(30)}
            className="no-touch-delay inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-2 font-mono text-[0.6rem] uppercase tracking-[0.18em] text-muted-foreground outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Plus className="size-3.5" />
            30 s
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="no-touch-delay inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-2 font-mono text-[0.6rem] uppercase tracking-[0.18em] text-muted-foreground outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
          >
            <SkipForward className="size-3.5" />
            {done ? "Cerrar" : "Saltar"}
          </button>
        </div>
      </div>
    </div>
  );
}
