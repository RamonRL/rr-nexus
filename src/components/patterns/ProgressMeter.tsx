import { cn } from "@/rr-design/components/cn";

export function ProgressMeter({
  done,
  total,
  showLabel = true,
  className,
}: {
  done: number;
  total: number;
  showLabel?: boolean;
  className?: string;
}) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  const complete = total > 0 && done >= total;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {showLabel ? (
        <div className="flex items-baseline justify-between font-mono text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground">
          <span>Progreso</span>
          <span className={cn("tabular", complete && "text-success")}>
            {done}/{total}
          </span>
        </div>
      ) : null}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none",
            complete ? "bg-success" : "bg-accent",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
