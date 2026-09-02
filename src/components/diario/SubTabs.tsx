"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavUnderline } from "@/components/NavProgress";
import { cn } from "@/rr-design/components/cn";

/**
 * Las subsecciones del Diario.
 *
 * Rutas de verdad y no pestañas de cliente, igual que en Fantasy: cada una lee
 * lo suyo en el servidor y tiene su URL, así que «mis decisiones pendientes» se
 * puede guardar en favoritos.
 *
 * El subrayado activo va en azur y no en el magenta del módulo: ese tono ya está
 * gastado en el raíl de la cabecera, y dos por pantalla son uno de más.
 */
const TABS = [
  { href: "/diario", label: "Hoy" },
  { href: "/diario/historial", label: "Historial" },
  { href: "/diario/decisiones", label: "Decisiones" },
];

export function SubTabs() {
  const pathname = usePathname();

  return (
    <nav aria-label="Secciones del Diario" className="-mx-1 overflow-x-auto">
      <div className="flex min-w-max gap-1 border-b border-border px-1">
        {TABS.map((tab) => {
          const active =
            tab.href === "/diario"
              ? pathname === "/diario"
              : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative -mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 outline-none",
                "font-mono text-[0.62rem] uppercase tracking-[0.18em]",
                "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
                "focus-visible:ring-2 focus-visible:ring-accent",
                active
                  ? "border-accent text-accent"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              <NavUnderline />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
