"use client";

import { useOptimistic, useTransition } from "react";
import { Check, Flame } from "lucide-react";
import { toast } from "sonner";
import { toggleHabitAction } from "@/app/(app)/habitos/actions";
import { cn } from "@/rr-design/components/cn";

export type ToggleHabit = {
  id: number;
  name: string;
  doneToday: boolean;
  streak: number;
};

/**
 * La lista de hábitos del día, marcable. Vive en el panel y en /habitos.
 *
 * Usa `useOptimistic` para que la casilla responda en el mismo frame del clic:
 * un tracker de hábitos que tarda 300 ms en reaccionar se deja de usar a la
 * semana. Si la escritura falla, el estado optimista se descarta solo al
 * refrescarse el árbol y se avisa con un toast — nunca se deja creer al usuario
 * que ha guardado algo que no se guardó.
 */
export function HabitToggleList({
  habits,
  date,
  compact = false,
}: {
  habits: ToggleHabit[];
  /** `YYYY-MM-DD` del día que se está marcando. */
  date: string;
  /** En el panel las filas van más apretadas que en la página del módulo. */
  compact?: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(
    habits,
    (state, { id, done }: { id: number; done: boolean }) =>
      state.map((h) =>
        h.id === id
          ? { ...h, doneToday: done, streak: done ? h.streak + 1 : Math.max(0, h.streak - 1) }
          : h,
      ),
  );

  function toggle(habit: ToggleHabit) {
    const done = !habit.doneToday;
    startTransition(async () => {
      setOptimistic({ id: habit.id, done });
      const result = await toggleHabitAction({ habitId: habit.id, date, done });
      if (!result.ok) {
        toast.error(result.error ?? "No se ha podido guardar.", {
          description: habit.name,
        });
      }
    });
  }

  if (optimistic.length === 0) {
    return (
      <p className="font-editorial text-sm text-muted-foreground">
        Todavía no hay hábitos. Se siembran con <code className="font-mono text-xs">pnpm db:seed</code>.
      </p>
    );
  }

  return (
    <ul className={cn("flex flex-col", isPending && "opacity-95")}>
      {optimistic.map((habit) => (
        <li key={habit.id}>
          <button
            type="button"
            onClick={() => toggle(habit)}
            aria-pressed={habit.doneToday}
            className={cn(
              "group flex w-full items-center gap-3 rounded-md text-left outline-none",
              "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
              "hover:bg-surface-2/60 focus-visible:ring-2 focus-visible:ring-accent",
              compact ? "px-2 py-2" : "px-3 py-2.5",
            )}
          >
            {/* La casilla: cuadrada y con borde, no un check flotante. */}
            <span
              className={cn(
                "grid size-5 shrink-0 place-items-center rounded-sm border",
                "transition-[background-color,border-color] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
                habit.doneToday
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border-strong bg-surface-2 text-transparent group-hover:border-accent/60",
              )}
            >
              <Check className="size-3.5" strokeWidth={3} />
            </span>

            <span
              className={cn(
                "min-w-0 flex-1 truncate text-sm transition-colors duration-150",
                habit.doneToday ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {habit.name}
            </span>

            {habit.streak > 0 ? (
              <span
                className={cn(
                  "tabular flex shrink-0 items-center gap-1 font-mono text-[0.62rem] tracking-[0.1em]",
                  habit.streak >= 7 ? "text-highlight" : "text-muted-foreground",
                )}
                title={`${habit.streak} días seguidos`}
              >
                <Flame className="size-3" />
                {habit.streak}
              </span>
            ) : null}
          </button>
        </li>
      ))}
    </ul>
  );
}
