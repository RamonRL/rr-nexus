/**
 * PageHeader — the standard top-of-page pattern: mono eyebrow → display title
 * → editorial description, with optional right-aligned actions. This opens
 * essentially every top-level page in an rr-design product.
 *
 *   <PageHeader
 *     eyebrow="Standings"
 *     title="League table"
 *     description="Updated live as results come in."
 *     actions={<Button>New entry</Button>}
 *   />
 */
import { cn } from "./cn";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        {eyebrow ? (
          <div className="flex items-center gap-2 pb-2">
            <span className="h-px w-4 bg-accent" />
            <span className="font-mono text-[0.6rem] uppercase tracking-[0.32em] text-muted-foreground">
              {eyebrow}
            </span>
          </div>
        ) : null}
        <h1 className="font-display text-4xl sm:text-5xl">{title}</h1>
        {description ? (
          <p className="max-w-2xl pt-2 font-editorial text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  );
}
