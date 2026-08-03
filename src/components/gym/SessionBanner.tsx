"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { ChevronRight, CloudOff } from "lucide-react";
import { formatDuration } from "@/lib/gym";
import * as store from "@/lib/gym-session-store";
import { useElapsedSeconds } from "@/lib/use-elapsed";

/**
 * La tira de "sesión en curso", visible desde cualquier página.
 *
 * Resuelve un problema concreto: Gimnasio no está entre los cuatro accesos de la
 * barra inferior del móvil, así que sin esto habría que ir a buscarlo por el menú
 * con el entrenamiento a medias. Es el patrón *banner* de la doctrina —
 * discreto, con una cuenta y una acción, no un cartel a pantalla completa.
 *
 * No se pinta dentro de la propia sesión: ahí ya hay un cronómetro más grande.
 */
export function SessionBanner() {
  const session = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  const pathname = usePathname();

  // Los reintentos de subida se enganchan aquí porque el banner está montado en
  // todas las páginas: así una sesión pendiente se sincroniza aunque el usuario
  // esté mirando otra cosa.
  useEffect(() => {
    store.wireSyncTriggers();
    if (store.getSnapshot()?.pendingSync) void store.flush();
  }, []);

  if (!session) return null;
  if (pathname.startsWith("/gimnasio/sesion")) return null;

  return <Banner session={session} />;
}

function Banner({ session }: { session: store.LocalSession }) {
  const elapsed = useElapsedSeconds(session.startedAt * 1000);
  const sets = session.sets.filter((s) => s.kind !== "calentamiento").length;

  return (
    <Link
      href="/gimnasio/sesion"
      className="group relative z-20 flex items-center gap-3 border-b border-accent/40 bg-[color-mix(in_oklch,var(--color-accent)_8%,var(--color-surface))] px-4 py-2.5 outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:bg-[color-mix(in_oklch,var(--color-accent)_14%,var(--color-surface))] focus-visible:ring-2 focus-visible:ring-accent sm:px-6 lg:px-8"
    >
      <span className="relative flex size-2 shrink-0">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-70 motion-reduce:animate-none" />
        <span className="relative inline-flex size-2 rounded-full bg-accent" />
      </span>

      <span className="font-mono text-[0.6rem] uppercase tracking-[0.24em] text-accent">
        Sesión en curso
      </span>

      <span className="tabular font-display text-lg leading-none text-foreground">
        {formatDuration(elapsed)}
      </span>

      <span className="hidden font-mono text-[0.58rem] uppercase tracking-[0.16em] text-muted-foreground sm:inline">
        {session.name} · {sets} series
      </span>

      {session.pendingSync ? (
        <CloudOff
          className="size-3.5 shrink-0 text-muted-foreground"
          aria-label="Pendiente de subir"
        />
      ) : null}

      <span className="ml-auto flex shrink-0 items-center gap-1 font-mono text-[0.58rem] uppercase tracking-[0.18em] text-muted-foreground group-hover:text-foreground">
        Continuar
        <ChevronRight className="size-3.5 transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </span>
    </Link>
  );
}
