import { cn } from "@/rr-design/components/cn";

type Tone = "muted" | "accent" | "success" | "warning" | "danger" | "highlight";

const dotTone: Record<Tone, string> = {
  muted: "bg-muted-foreground",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  highlight: "bg-highlight",
};

const textTone: Record<Tone, string> = {
  muted: "text-muted-foreground",
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  highlight: "text-highlight",
};

/**
 * A mono status mark with a leading dot (optionally pulsing for "live"). Sits on
 * the right of a boxscore-card header.
 */
export function StatusPill({
  label,
  tone = "muted",
  live = false,
  className,
}: {
  label: string;
  tone?: Tone;
  live?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.2em]",
        textTone[tone],
        className,
      )}
    >
      <span className="relative flex size-1.5">
        {live ? (
          <span
            className={cn(
              "absolute inline-flex size-full animate-ping rounded-full opacity-70 motion-reduce:animate-none",
              dotTone[tone],
            )}
          />
        ) : null}
        <span className={cn("relative inline-flex size-1.5 rounded-full", dotTone[tone])} />
      </span>
      {label}
    </span>
  );
}
