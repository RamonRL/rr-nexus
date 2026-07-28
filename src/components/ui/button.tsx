import { forwardRef } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/rr-design/components/cn";

type Variant = "primary" | "outline" | "ghost" | "subtle" | "danger";
type Size = "sm" | "md" | "lg" | "icon";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-sans font-medium " +
  "transition-[transform,background-color,border-color,box-shadow,color] duration-150 " +
  "ease-[cubic-bezier(0.2,0.8,0.2,1)] outline-none focus-visible:ring-2 focus-visible:ring-accent " +
  "focus-visible:ring-offset-1 focus-visible:ring-offset-bg active:translate-y-px " +
  "disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0";

const variants: Record<Variant, string> = {
  primary:
    "bg-primary text-primary-foreground hover:brightness-110 shadow-[var(--shadow-elev-1)]",
  outline:
    "border border-border bg-surface text-foreground hover:border-accent/50 hover:bg-surface-2",
  ghost: "text-muted-foreground hover:bg-surface-2 hover:text-foreground",
  subtle: "bg-surface-2 text-foreground hover:bg-surface-3",
  danger: "bg-danger text-bg hover:brightness-110",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-xs [&_svg]:size-4",
  md: "h-9 px-4 text-sm [&_svg]:size-4",
  lg: "h-11 px-6 text-base [&_svg]:size-5",
  icon: "size-9 [&_svg]:size-4",
};

export const Button = forwardRef<
  HTMLButtonElement,
  React.ComponentProps<"button"> & { variant?: Variant; size?: Size; asChild?: boolean }
>(({ className, variant = "primary", size = "md", asChild, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp ref={ref} className={cn(base, variants[variant], sizes[size], className)} {...props} />
  );
});
Button.displayName = "Button";
