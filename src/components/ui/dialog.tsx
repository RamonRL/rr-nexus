"use client";

import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/rr-design/components/cn";

export const Dialog = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogClose = RadixDialog.Close;

const contentSizes = {
  md: "w-[calc(100vw-2rem)] max-w-lg max-h-[85vh]",
  xl: "w-[calc(100vw-2rem)] max-w-4xl max-h-[90vh]",
};

export function DialogContent({
  className,
  children,
  size = "md",
  ...props
}: React.ComponentProps<typeof RadixDialog.Content> & { size?: keyof typeof contentSizes }) {
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay
        className={cn(
          "fixed inset-0 z-50 bg-bg/70 backdrop-blur-sm",
          "data-[state=open]:animate-in data-[state=open]:fade-in-0",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
          "motion-reduce:animate-none",
        )}
      />
      <RadixDialog.Content
        className={cn(
          "fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2",
          "overflow-y-auto rounded-lg border border-border bg-surface p-6",
          "shadow-[var(--shadow-elev-2)] outline-none",
          "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
          "duration-200 motion-reduce:animate-none",
          contentSizes[size],
          className,
        )}
        {...props}
      >
        {children}
        <RadixDialog.Close
          aria-label="Cerrar"
          className={cn(
            "absolute right-4 top-4 grid size-7 place-items-center rounded-md text-muted-foreground outline-none",
            "transition-colors duration-150 hover:bg-surface-2 hover:text-foreground",
            "focus-visible:ring-2 focus-visible:ring-accent",
          )}
        >
          <X className="size-4" />
        </RadixDialog.Close>
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}

export function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mb-5 space-y-1.5 pr-6", className)} {...props} />;
}

export function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof RadixDialog.Title>) {
  return <RadixDialog.Title className={cn("font-display text-2xl leading-none", className)} {...props} />;
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof RadixDialog.Description>) {
  return (
    <RadixDialog.Description
      className={cn("font-editorial text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

export function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mt-6 flex items-center justify-end gap-2", className)} {...props} />;
}
