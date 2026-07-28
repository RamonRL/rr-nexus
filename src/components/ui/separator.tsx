import { cn } from "@/rr-design/components/cn";

export function Separator({
  className,
  orientation = "horizontal",
  dashed = false,
  ...props
}: React.ComponentProps<"div"> & {
  orientation?: "horizontal" | "vertical";
  dashed?: boolean;
}) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      className={cn(
        orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
        dashed
          ? "border-0 border-dashed border-border " +
              (orientation === "horizontal" ? "border-t" : "border-l") +
              " bg-transparent"
          : "bg-border",
        className,
      )}
      {...props}
    />
  );
}
