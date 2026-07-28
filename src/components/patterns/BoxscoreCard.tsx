import { cn } from "@/rr-design/components/cn";

/**
 * The recurring "boxscore card": a mono header strip (a code/label on the left,
 * a status mark on the right) over a surface-2 band, then a surface body.
 * The single most reused card shape in the system.
 */
export function BoxscoreCard({
  code,
  status,
  children,
  live = false,
  className,
  bodyClassName,
}: {
  code: React.ReactNode;
  status?: React.ReactNode;
  children: React.ReactNode;
  live?: boolean;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border border-border bg-surface",
        live && "live-glow border-accent/40",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-2 px-4 py-2">
        <span className="min-w-0 truncate font-mono text-[0.62rem] uppercase tracking-[0.22em] text-muted-foreground">
          {code}
        </span>
        {status ? <div className="shrink-0">{status}</div> : null}
      </div>
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </div>
  );
}
