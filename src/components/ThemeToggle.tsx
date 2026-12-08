"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { THEME_COOKIE } from "@/lib/theme";
import { cn } from "@/rr-design/components/cn";

/**
 * El tema se lee del propio `<html>`: es la única fuente de verdad, la pone el
 * servidor desde la cookie y la cambia el botón. Así cualquier componente que
 * necesite saberlo —el mapa, que no puede leer variables CSS— se entera al
 * momento sin un contexto más.
 */
const subscribe = (cb: () => void) => {
  const observer = new MutationObserver(cb);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
};

export function useIsDark(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => true,
  );
}

function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  document.cookie = `${THEME_COOKIE}=${dark ? "dark" : "light"}; path=/; max-age=31536000; samesite=lax`;
}

export function ThemeToggle({ className }: { className?: string }) {
  const dark = useIsDark();
  const label = dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro";

  return (
    <button
      type="button"
      onClick={() => applyTheme(!dark)}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground outline-none",
        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent",
        className,
      )}
    >
      {dark ? <Sun className="size-[1.1rem]" /> : <Moon className="size-[1.1rem]" />}
    </button>
  );
}
