"use client";

import { useMemo, useSyncExternalStore } from "react";
import { Check } from "lucide-react";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import type { Line } from "@/lib/shopping";
import { cn } from "@/rr-design/components/cn";

/*
 * Lo tachado vive en localStorage del móvil con el que se compra: es un estado
 * de usar y tirar, no algo que haya que ver desde otro dispositivo. Se lee con
 * useSyncExternalStore, como el sidebar, y un evento propio avisa a las demás
 * secciones de la página.
 */
const EVENT = "rr-compra";

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function read(key: string): string {
  try {
    return localStorage.getItem(key) ?? "[]";
  } catch {
    return "[]";
  }
}

function parse(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function write(key: string, ids: string[]) {
  try {
    if (ids.length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // Modo privado o storage lleno: lo tachado simplemente no se recuerda.
  }
  window.dispatchEvent(new Event(EVENT));
}

/**
 * Una sección de la lista, con cada producto tachable de un toque. `storageKey`
 * identifica la tanda (despensa o fresco de una semana concreta), así que una
 * semana nueva arranca sin tachar.
 */
export function ShoppingSection({
  title,
  hint,
  lines,
  storageKey,
}: {
  title: string;
  hint: string;
  lines: Line[];
  storageKey: string;
}) {
  const raw = useSyncExternalStore(subscribe, () => read(storageKey), () => "[]");
  const checked = useMemo(() => new Set<string>(parse(raw)), [raw]);
  const sections = [...new Set(lines.map((l) => l.section))];
  const done = lines.filter((l) => checked.has(l.id)).length;

  function toggle(id: string) {
    const next = new Set(checked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    write(storageKey, [...next]);
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Eyebrow>
          {title} · {done}/{lines.length}
        </Eyebrow>
        <span className="flex items-baseline gap-4 font-editorial text-xs text-muted-foreground">
          {hint}
          {done > 0 ? (
            <button
              type="button"
              onClick={() => write(storageKey, [])}
              className="font-mono text-[0.55rem] uppercase tracking-[0.18em] outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
            >
              Desmarcar
            </button>
          ) : null}
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {sections.map((section) => (
          <div key={section} className="rounded-lg border border-border bg-surface p-2">
            <h3 className="px-2 pb-1 pt-2 font-mono text-[0.55rem] uppercase tracking-[0.22em] text-muted-foreground">
              {section}
            </h3>
            <ul className="flex flex-col">
              {lines
                .filter((l) => l.section === section)
                .map((l) => {
                  const on = checked.has(l.id);
                  return (
                    <li key={l.id}>
                      <button
                        type="button"
                        onClick={() => toggle(l.id)}
                        aria-pressed={on}
                        className={cn(
                          "flex w-full items-baseline gap-3 rounded-md px-2 py-2 text-left font-editorial text-sm outline-none",
                          "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent",
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "grid size-4 shrink-0 translate-y-0.5 place-items-center rounded-sm border transition-colors duration-150",
                            on ? "border-accent bg-accent/15 text-accent" : "border-border",
                          )}
                        >
                          {on ? <Check className="size-3" /> : null}
                        </span>
                        <span
                          className={cn(
                            "min-w-0 flex-1",
                            on
                              ? "text-muted-foreground/50 line-through"
                              : l.amount === null
                                ? "text-muted-foreground"
                                : "text-foreground/90",
                          )}
                        >
                          {l.name}
                        </span>
                        <span
                          className={cn(
                            "tabular shrink-0 text-right",
                            on ? "text-muted-foreground/40" : "text-muted-foreground",
                          )}
                        >
                          {l.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
