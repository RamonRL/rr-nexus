"use client";

import { useOptimistic, useTransition } from "react";
import { House } from "lucide-react";
import { toast } from "sonner";
import { setHomeLunchAction } from "@/app/(app)/nutricion/actions";
import { cn } from "@/rr-design/components/cn";

const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie"];

/**
 * Lunes a viernes de una semana: encendido es comer en casa. Por defecto se
 * va a la oficina, así que solo se marcan las excepciones.
 */
export function HomeLunchToggles({ dates, home }: { dates: string[]; home: string[] }) {
  const [, startTransition] = useTransition();
  const [homeSet, apply] = useOptimistic(new Set(home), (current, change: { date: string; on: boolean }) => {
    const next = new Set(current);
    if (change.on) next.add(change.date);
    else next.delete(change.date);
    return next;
  });

  function toggle(date: string) {
    const on = !homeSet.has(date);
    startTransition(async () => {
      apply({ date, on });
      const result = await setHomeLunchAction({ date, home: on });
      if (!result.ok) toast.error(result.error ?? "No se ha podido guardar.");
    });
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {dates.map((date, i) => {
        const on = homeSet.has(date);
        return (
          <button
            key={date}
            type="button"
            onClick={() => toggle(date)}
            aria-pressed={on}
            aria-label={`${DAYS[i]}: ${on ? "como en casa" : "como en la cantina"}`}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-3 py-2 font-mono text-[0.6rem] uppercase tracking-[0.14em] outline-none",
              "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
              on
                ? "border-accent/60 bg-accent/10 text-foreground"
                : "border-border bg-surface text-muted-foreground hover:text-foreground",
            )}
          >
            {on ? <House className="size-3.5 text-accent" /> : null}
            {DAYS[i]}
          </button>
        );
      })}
    </div>
  );
}
