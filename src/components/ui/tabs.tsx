"use client";

import { createContext, useContext, useId, useState } from "react";
import { cn } from "@/rr-design/components/cn";

type TabsContextValue = { value: string; setValue: (v: string) => void; idBase: string };
const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(component: string) {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error(`<${component}> must be used inside <Tabs>`);
  return ctx;
}

/** Segmented tabs — mono uppercase, underline active state. All panels stay
 * mounted (hidden via CSS) so client state inside them survives tab switches. */
export function Tabs({
  defaultValue,
  children,
  className,
}: {
  defaultValue: string;
  children: React.ReactNode;
  className?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const idBase = useId();
  return (
    <TabsContext.Provider value={{ value, setValue, idBase }}>
      <div className={cn("space-y-6", className)}>{children}</div>
    </TabsContext.Provider>
  );
}

export function TabsList({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      role="tablist"
      className={cn("flex flex-wrap gap-1 border-b border-border", className)}
    >
      {children}
    </div>
  );
}

export function TabsTrigger({ value, children }: { value: string; children: React.ReactNode }) {
  const ctx = useTabsContext("TabsTrigger");
  const active = ctx.value === value;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      id={`${ctx.idBase}-tab-${value}`}
      aria-controls={`${ctx.idBase}-panel-${value}`}
      onClick={() => ctx.setValue(value)}
      className={cn(
        "-mb-px shrink-0 whitespace-nowrap rounded-t-sm border-b-2 px-3 py-2.5 outline-none",
        "font-mono text-[0.62rem] uppercase tracking-[0.18em]",
        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        "focus-visible:ring-2 focus-visible:ring-accent",
        active
          ? "border-accent text-accent"
          : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export function TabsContent({
  value,
  children,
  className,
}: {
  value: string;
  children: React.ReactNode;
  className?: string;
}) {
  const ctx = useTabsContext("TabsContent");
  const active = ctx.value === value;
  return (
    <div
      role="tabpanel"
      id={`${ctx.idBase}-panel-${value}`}
      aria-labelledby={`${ctx.idBase}-tab-${value}`}
      hidden={!active}
      className={className}
    >
      {children}
    </div>
  );
}
