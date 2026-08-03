"use client";

import { useEffect, useRef } from "react";
import { Minus, Plus, SkipForward } from "lucide-react";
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
  /** Segundos a sumar; negativo para restar. */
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

  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="flex flex-col items-center gap-4 py-2">
      <p className="font-mono text-[0.6rem] uppercase tracking-[0.3em] text-muted-foreground">
        {done ? "Descanso terminado" : "Descanso"}
      </p>

      {/* El anillo manda: durante el descanso es lo único que se mira, muchas
          veces desde el otro lado del banco. */}
      <div className="relative grid size-[9.5rem] place-items-center">
        <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            strokeWidth="6"
            className="stroke-surface-3"
          />
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
            className={cn(
              "transition-[stroke-dashoffset] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none",
              done ? "stroke-success" : "stroke-accent",
            )}
          />
        </svg>
        <span className="relative flex flex-col items-center">
          <span
            className={cn(
              "tabular font-display text-5xl leading-none",
              done ? "text-success" : "text-foreground",
            )}
          >
            {done ? "0:00" : formatDuration(remaining)}
          </span>
          <span className="tabular mt-1 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
            {done ? (
              overdue > 3 ? (
                <>hace {formatDuration(overdue)}</>
              ) : (
                "a por la siguiente"
              )
            ) : (
              <>de {formatDuration(durationSec)}</>
            )}
          </span>
        </span>
      </div>

      <div className="flex w-full items-stretch gap-2">
        <RestButton onClick={() => onAdd(-30)} disabled={durationSec <= 30} label="Restar 30 segundos">
          <Minus className="size-4" />
          30 s
        </RestButton>
        <RestButton onClick={() => onAdd(30)} label="Sumar 30 segundos">
          <Plus className="size-4" />
          30 s
        </RestButton>
        <RestButton onClick={onSkip} label={done ? "Cerrar el descanso" : "Saltar el descanso"} primary>
          <SkipForward className="size-4" />
          {done ? "Cerrar" : "Saltar"}
        </RestButton>
      </div>
    </div>
  );
}

function RestButton({
  onClick,
  disabled,
  label,
  primary,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  label: string;
  primary?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "no-touch-delay flex h-14 flex-1 items-center justify-center gap-1.5 rounded-md border font-mono text-[0.62rem] uppercase tracking-[0.16em] outline-none",
        "transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        "active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-accent",
        "disabled:pointer-events-none disabled:opacity-30",
        "motion-reduce:transition-none motion-reduce:active:scale-100",
        primary
          ? "border-accent/60 bg-accent/10 text-foreground"
          : "border-border bg-surface text-muted-foreground hover:border-accent/50 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
