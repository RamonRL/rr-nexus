/**
 * EmptyState — never a bare "No data." An icon in a tinted square, a display
 * title, an editorial line, an optional CTA, over a textured backdrop so even
 * "empty" looks designed.
 *
 *   <EmptyState
 *     icon={<Inbox className="size-5" />}
 *     title="Nothing here yet"
 *     description="Once entries come in, they'll show up right here."
 *     action={<Button>Create the first one</Button>}
 *   />
 */
import { cn } from "./cn";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "dot-grid relative grid place-items-center rounded-lg border border-border bg-surface px-6 py-16 text-center",
        className,
      )}
    >
      <div className="max-w-sm">
        {icon ? (
          <div className="mx-auto mb-4 grid size-12 place-items-center rounded-md bg-surface-2 text-accent">
            {icon}
          </div>
        ) : null}
        <h2 className="font-display text-2xl">{title}</h2>
        {description ? (
          <p className="mx-auto mt-1.5 max-w-xs font-editorial text-sm text-muted-foreground">
            {description}
          </p>
        ) : null}
        {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
      </div>
    </div>
  );
}
