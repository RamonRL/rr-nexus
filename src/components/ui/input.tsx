import { cn } from "@/rr-design/components/cn";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-9 w-full rounded-md border border-border bg-surface-2 px-3 text-sm text-foreground",
        "placeholder:text-muted-foreground/70 outline-none",
        "transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        "focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
