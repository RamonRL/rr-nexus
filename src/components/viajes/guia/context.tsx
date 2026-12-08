"use client";

import { createContext, useContext, useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { toggleTripCheckAction } from "@/app/(app)/viajes/actions";
import type { Place } from "@/lib/trip-guide";

/**
 * Lo que comparten todas las secciones de una guía: los sitios, qué está
 * hecho, y cómo saltar al mapa desde cualquier parte.
 */
type Guide = {
  /** La guía compartida con los demás: se ve lo marcado, pero no se marca. */
  readOnly: boolean;
  place: (id: string) => Place | undefined;
  isDone: (key: string) => boolean;
  toggle: (key: string, label: string) => void;
  showOnMap: (id: string) => void;
};

const GuideContext = createContext<Guide | null>(null);

export function useGuide(): Guide {
  const ctx = useContext(GuideContext);
  if (!ctx) throw new Error("useGuide fuera de una guía");
  return ctx;
}

export function GuideProvider({
  tripId,
  places,
  checks,
  showOnMap,
  readOnly = false,
  children,
}: {
  tripId: number;
  places: Place[];
  checks: string[];
  showOnMap: (id: string) => void;
  readOnly?: boolean;
  children: React.ReactNode;
}) {
  const [, startTransition] = useTransition();
  const [done, setDone] = useOptimistic(
    new Set(checks),
    (current: Set<string>, change: { key: string; done: boolean }) => {
      const next = new Set(current);
      if (change.done) next.add(change.key);
      else next.delete(change.key);
      return next;
    },
  );

  const byId = new Map(places.map((p) => [p.id, p]));

  function toggle(key: string, label: string) {
    if (readOnly) return;
    const next = !done.has(key);
    startTransition(async () => {
      setDone({ key, done: next });
      const result = await toggleTripCheckAction({ tripId, key, label, done: next });
      if (!result.ok) toast.error(result.error ?? "No se ha podido guardar.");
    });
  }

  return (
    <GuideContext.Provider
      value={{ readOnly, place: (id) => byId.get(id), isDone: (key) => done.has(key), toggle, showOnMap }}
    >
      {children}
    </GuideContext.Provider>
  );
}
