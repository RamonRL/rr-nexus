import { cn } from "@/rr-design/components/cn";

type Tone =
  | "neutral"
  | "muted"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "highlight"
  | "outline";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-2 text-muted-foreground border-transparent",
  muted: "bg-surface-2 text-muted-foreground border-transparent",
  accent:
    "border-transparent bg-[color-mix(in_oklch,var(--color-accent)_18%,transparent)] text-accent",
  success:
    "border-transparent bg-[color-mix(in_oklch,var(--color-success)_18%,transparent)] text-success",
  warning:
    "border-transparent bg-[color-mix(in_oklch,var(--color-warning)_20%,transparent)] text-warning",
  danger:
    "border-transparent bg-[color-mix(in_oklch,var(--color-danger)_18%,transparent)] text-danger",
  highlight:
    "border-transparent bg-[color-mix(in_oklch,var(--color-highlight)_22%,transparent)] text-highlight",
  outline: "border-border text-muted-foreground",
};

export function Badge({
  className,
  tone = "neutral",
  ...props
}: React.ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5",
        "font-mono text-[0.62rem] uppercase tracking-[0.14em]",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
