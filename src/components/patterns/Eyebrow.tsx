import { cn } from "@/rr-design/components/cn";

/**
 * The mono eyebrow — the rr-design signature: small, uppercase, wide-tracked,
 * next to a 1px accent rule. Section kickers, column headers, legends.
 */
export function Eyebrow({
  children,
  rule = true,
  tone = "muted",
  className,
}: {
  children: React.ReactNode;
  rule?: boolean;
  tone?: "muted" | "accent";
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      {rule ? <span className="h-px w-4 bg-accent" /> : null}
      <span
        className={cn(
          "font-mono text-[0.6rem] uppercase tracking-[0.32em]",
          tone === "accent" ? "text-accent" : "text-muted-foreground",
        )}
      >
        {children}
      </span>
    </div>
  );
}
