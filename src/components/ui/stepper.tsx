"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/rr-design/components/cn";

/**
 * El control de peso y repeticiones de la sesión.
 *
 * Está dimensionado para usarse de pie, sudando y con una mano: los botones
 * pasan de sobra de los 44 px que pide Apple como objetivo táctil mínimo, y el
 * número va en display tabular y grande para poder leerlo de un vistazo desde la
 * distancia a la que se deja el móvil en el banco.
 *
 * El valor también es editable a mano: para saltar de 20 a 90 kg, treinta y cinco
 * toques serían absurdos. El input usa `inputMode="decimal"` para que iOS abra el
 * teclado numérico.
 */
export function Stepper({
  value,
  onChange,
  step = 2.5,
  min = 0,
  max = 999,
  label,
  suffix,
  decimals = false,
  disabled = false,
  size = "md",
  className,
}: {
  value: number;
  onChange: (next: number) => void;
  step?: number;
  min?: number;
  max?: number;
  label: string;
  suffix?: string;
  /** El peso admite decimales; las repeticiones no. */
  decimals?: boolean;
  disabled?: boolean;
  /** "lg" para la barra de acción de la sesión, donde manda el tamaño. */
  size?: "md" | "lg";
  className?: string;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));

  const bump = (delta: number) => {
    const next = clamp(value + delta);
    // Se redondea al paso para no acumular sumas como 72.49999999999999.
    onChange(decimals ? Math.round(next * 100) / 100 : Math.round(next));
  };

  return (
    <div className={cn("no-touch-delay flex flex-col gap-2", className)}>
      <span className="text-center font-mono text-[0.55rem] uppercase tracking-[0.28em] text-muted-foreground">
        {label}
      </span>

      <div className="flex items-stretch gap-1.5">
        <StepButton
          onClick={() => bump(-step)}
          disabled={disabled || value <= min}
          label={`Bajar ${label}`}
          size={size}
        >
          <Minus className={size === "lg" ? "size-6" : "size-5"} strokeWidth={2.5} />
        </StepButton>

        <div
          className={cn(
            "relative flex min-w-0 flex-1 items-center justify-center rounded-md border border-border bg-surface-2 px-1",
            size === "lg" && "min-h-16",
          )}
        >
          <input
            type="text"
            inputMode="decimal"
            value={formatValue(value, decimals)}
            disabled={disabled}
            onChange={(e) => {
              // Se acepta la coma decimal: es lo que teclea un teclado español.
              const raw = e.target.value.replace(",", ".").replace(/[^\d.]/g, "");
              const parsed = Number.parseFloat(raw);
              if (Number.isFinite(parsed)) onChange(clamp(parsed));
              else if (raw === "") onChange(min);
            }}
            onFocus={(e) => e.currentTarget.select()}
            aria-label={label}
            className={cn(
              // Un peso con decimales ("62,5") son cuatro caracteres y a text-4xl
              // no cabía en la casilla: manda que se lea entero, no que sea grande.
              "tabular w-full bg-transparent text-center font-display leading-none text-foreground outline-none disabled:opacity-50",
              size === "lg" ? "text-3xl" : "text-2xl",
            )}
          />
          {suffix ? (
            <span className="pointer-events-none absolute bottom-1 right-2 font-mono text-[0.5rem] uppercase tracking-[0.2em] text-muted-foreground">
              {suffix}
            </span>
          ) : null}
        </div>

        <StepButton
          onClick={() => bump(step)}
          disabled={disabled || value >= max}
          label={`Subir ${label}`}
          size={size}
        >
          <Plus className={size === "lg" ? "size-6" : "size-5"} strokeWidth={2.5} />
        </StepButton>
      </div>
    </div>
  );
}

function StepButton({
  onClick,
  disabled,
  label,
  size = "md",
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  label: string;
  size?: "md" | "lg";
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cn(
        // 3rem ya pasa del mínimo táctil de 44 px; 4rem es el tamaño de la barra
        // de acción, que se pulsa docenas de veces por sesión y con prisa.
        size === "lg" ? "size-16" : "size-12",
        "grid shrink-0 place-items-center rounded-md border border-border bg-surface text-foreground outline-none",
        "transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        "hover:border-accent/50 hover:bg-surface-2 active:scale-95",
        "focus-visible:ring-2 focus-visible:ring-accent",
        "disabled:pointer-events-none disabled:opacity-40",
        "motion-reduce:transition-none motion-reduce:active:scale-100",
      )}
    >
      {children}
    </button>
  );
}

function formatValue(value: number, decimals: boolean): string {
  if (!decimals) return String(Math.round(value));
  // Se muestra con coma, como se escribe en español, y sin ceros de relleno.
  return String(Number(value.toFixed(2))).replace(".", ",");
}
