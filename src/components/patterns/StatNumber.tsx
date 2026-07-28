import { cn } from "@/rr-design/components/cn";

/**
 * Scoreboard number — a big condensed-display tabular figure with a small mono
 * label. The number is meant to be genuinely large.
 */
export function StatNumber({
  value,
  label,
  sub,
  glow = false,
  tone = "foreground",
  className,
}: {
  value: React.ReactNode;
  label: string;
  sub?: string;
  glow?: boolean;
  tone?: "foreground" | "accent" | "success" | "warning" | "danger";
  className?: string;
}) {
  const toneClass = {
    foreground: "text-foreground",
    accent: "text-accent",
    success: "text-success",
    warning: "text-warning",
    danger: "text-danger",
  }[tone];

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <span className="font-mono text-[0.6rem] uppercase tracking-[0.28em] text-muted-foreground">
        {label}
      </span>
      <span
        className={cn(
          "font-display tabular text-5xl leading-none",
          toneClass,
          glow && "glow-accent",
        )}
      >
        {value}
      </span>
      {sub ? (
        <span className="font-editorial text-xs text-muted-foreground">{sub}</span>
      ) : null}
    </div>
  );
}
