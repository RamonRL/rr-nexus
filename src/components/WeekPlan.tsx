import Link from "next/link";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { DAY_NAMES, DAY_TYPE_LABEL, dayType, WEEK, type Block } from "@/lib/week";
import { cn } from "@/rr-design/components/cn";

/**
 * La semana tipo, en siete columnas. Hoy es la única que lleva accent: es el
 * estado vivo de la pantalla. El trabajo se pinta apagado porque es el fondo
 * sobre el que pasa todo lo demás, no un evento.
 */
export function WeekPlan({ todayIndex }: { todayIndex: number }) {
  return (
    <section className="flex flex-col gap-4">
      <Eyebrow>La semana</Eyebrow>
      <ol className="grid gap-2 lg:grid-cols-7">
        {WEEK.map((blocks, i) => {
          const isToday = i === todayIndex;
          return (
            <li
              key={DAY_NAMES[i]}
              aria-current={isToday ? "date" : undefined}
              className={cn(
                "flex gap-4 rounded-lg border bg-surface p-3.5 lg:flex-col lg:gap-3",
                isToday ? "border-accent/60 shadow-[var(--shadow-accent)]" : "border-border",
              )}
            >
              <div className="flex w-24 shrink-0 flex-col gap-1 lg:w-auto">
                <span
                  className={cn(
                    "font-display text-lg leading-none",
                    isToday ? "text-accent" : "text-foreground",
                  )}
                >
                  {DAY_NAMES[i]}
                </span>
                <span className="font-mono text-[0.5rem] uppercase tracking-[0.18em] text-muted-foreground">
                  {isToday ? "Hoy · " : ""}
                  {DAY_TYPE_LABEL[dayType(blocks)]}
                </span>
              </div>

              {blocks.length > 0 ? (
                <ul className="flex min-w-0 flex-1 flex-col gap-2">
                  {blocks.map((b) => (
                    <li key={`${b.kind}-${b.start}`}>
                      <BlockLine block={b} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex-1 font-editorial text-xs text-muted-foreground/70">
                  Libre. Piernas frescas para el partido.
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function BlockLine({ block }: { block: Block }) {
  const muted = block.kind === "trabajo";
  const body = (
    <>
      <span className="tabular block font-mono text-[0.55rem] tracking-[0.08em] text-muted-foreground">
        {block.start}
        {block.end ? `–${block.end}` : ""}
      </span>
      <span
        className={cn(
          "block font-editorial text-sm leading-snug",
          muted ? "text-muted-foreground/70" : "text-foreground/90",
        )}
      >
        {block.label}
        {block.note ? (
          <span className="text-muted-foreground/60"> · {block.note}</span>
        ) : null}
      </span>
    </>
  );

  if (block.kind !== "gimnasio") return body;
  return (
    <Link
      href="/gimnasio"
      className="block rounded-sm outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
    >
      {body}
    </Link>
  );
}
