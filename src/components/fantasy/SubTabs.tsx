"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavUnderline } from "@/components/NavProgress";
import { cn } from "@/rr-design/components/cn";

/**
 * Las subsecciones de Fantasy.
 *
 * Son rutas de verdad y no pestañas de cliente: cada una lee lo suyo en el
 * servidor (el catálogo son casi setecientos jugadores, y no tiene sentido
 * traerlos para mirar el libro mayor), y así cada pantalla tiene su propia URL.
 *
 * El subrayado activo va en azur, no en el hue del módulo: el tono de Fantasy ya
 * está gastado en el raíl de la cabecera, y dos tonos por pantalla son uno de más.
 */
const TABS = [
  { href: "/fantasy", label: "Liga" },
  { href: "/fantasy/mercado", label: "Mercado" },
  { href: "/fantasy/clausulas", label: "Cláusulas" },
  { href: "/fantasy/plantillas", label: "Plantillas" },
  { href: "/fantasy/jugadores", label: "Jugadores" },
];

export function SubTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Secciones de Fantasy"
      // Se desplaza en el móvil, pero sin máscara de desvanecido: apagaba la
      // última pestaña hasta hacerla ilegible. La barra de scroll ya avisa.
      className="-mx-1 overflow-x-auto"
    >
      <div className="flex min-w-max gap-1 border-b border-border px-1">
        {TABS.map((tab) => {
          // `/fantasy` solo casa exacto; el resto por prefijo, para que la ficha
          // de un jugador siga iluminando "Jugadores".
          const active =
            tab.href === "/fantasy" ? pathname === "/fantasy" : pathname.startsWith(tab.href);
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
