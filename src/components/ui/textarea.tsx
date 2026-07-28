import { cn } from "@/rr-design/components/cn";

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "min-h-20 w-full rounded-md border border-border bg-surface-2 px-3 py-2 text-sm text-foreground",
        "placeholder:text-muted-foreground/70 outline-none resize-y",
        "transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        "focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
