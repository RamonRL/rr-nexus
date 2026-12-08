"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { ChevronsLeft, ChevronsRight, Menu, X } from "lucide-react";
import hlogoImg from "@/assets/brand/hlogo.png";
import logoImg from "@/assets/brand/logo.png";
import { CommandPalette, openPalette } from "@/components/CommandPalette";
import { NavIcon, NavProgressProvider } from "@/components/NavProgress";
import { PageTransition } from "@/components/PageTransition";
import { SessionBanner } from "@/components/gym/SessionBanner";
import {
  activeHref,
  allNavItems,
  type ExternalSystem,
  type NavItem,
  navGroups,
  settingsItem,
} from "@/components/nav-config";
import { modStyle } from "@/components/patterns/module";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserMenu } from "@/components/UserMenu";
import { cn } from "@/rr-design/components/cn";

/* ── Estado del sidebar colapsado ────────────────────────────────────────────
 * Vive en localStorage y se lee con useSyncExternalStore para que no haya un
 * frame con el sidebar en el estado equivocado tras la hidratación. Un evento
 * propio hace de canal de suscripción. */
const COLLAPSE_KEY = "rr-nexus:sidebar-collapsed";

function subscribeCollapsed(cb: () => void) {
  window.addEventListener("rr-sidebar", cb);
  return () => window.removeEventListener("rr-sidebar", cb);
}
function readCollapsed() {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}
function writeCollapsed(v: boolean) {
  try {
    localStorage.setItem(COLLAPSE_KEY, v ? "1" : "0");
  } catch {
    // Modo privado o storage lleno: el colapso simplemente no se recuerda.
  }
  window.dispatchEvent(new Event("rr-sidebar"));
}

function Brand({
  compact = false,
  fit = "width",
  onClick,
}: {
  compact?: boolean;
  /** "width" llena el ancho disponible (sidebar); "height" fija la altura de fila. */
  fit?: "width" | "height";
  onClick?: () => void;
}) {
  return (
    <Link
      href="/"
      onClick={onClick}
      aria-label="RR Nexus — inicio"
      className={cn(
        "flex items-center justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-accent",
        fit === "width" && "w-full",
      )}
    >
      {compact ? (
        <Image src={logoImg} alt="RR Nexus" priority sizes="40px" className="size-9 w-auto" />
      ) : (
        <Image
          src={hlogoImg}
          alt="RR Nexus"
          priority
          sizes="220px"
          className={fit === "width" ? "h-auto w-full" : "h-7 w-auto"}
        />
      )}
    </Link>
  );
}

function NavLink({
  item,
  isActive,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  isActive: boolean;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      style={modStyle(item.colorVar)}
      title={collapsed ? item.label : undefined}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm outline-none",
        "transition-[background-color,color] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        "focus-visible:ring-2 focus-visible:ring-accent",
        collapsed && "justify-center px-0",
        isActive
          ? "bg-surface-2 text-foreground"
          : "text-muted-foreground hover:bg-surface-2/60 hover:text-foreground",
      )}
    >
      {/* El raíl activo lleva el hue del módulo: es su única marca de color. */}
      {isActive ? (
        <span
          aria-hidden
          className="bg-mod absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r"
        />
      ) : null}
      <NavIcon spinnerClassName="size-4">
        <Icon
          className={cn(
            "size-4 shrink-0 transition-colors duration-150",
            isActive ? "text-mod" : "text-muted-foreground group-hover:text-foreground",
          )}
        />
      </NavIcon>
      {!collapsed ? (
        <>
          <span className="min-w-0 flex-1 truncate font-mono text-[0.78rem] uppercase tracking-[0.13em]">
            {item.label}
          </span>
          {item.external ? (
            <span
              aria-label="sistema externo"
              className="shrink-0 font-mono text-[0.6rem] text-muted-foreground/50"
            >
              ↗
            </span>
          ) : null}
        </>
      ) : null}
    </Link>
  );
}

function NavLinks({
  pathname,
  collapsed = false,
  onNavigate,
}: {
  pathname: string;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const active = activeHref(pathname);
  return (
    <nav className="flex flex-col gap-5">
      {navGroups.map((group, i) => (
        <div key={group.eyebrow || `grupo-${i}`} className="flex flex-col gap-1">
          {group.eyebrow ? (
            collapsed ? (
              <span aria-hidden className="mx-auto mb-1 h-px w-5 bg-border" />
            ) : (
              <span className="px-3 pb-1 font-mono text-[0.55rem] uppercase tracking-[0.3em] text-muted-foreground/70">
                {group.eyebrow}
              </span>
            )
          ) : null}
          {group.items.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              isActive={item.href === active}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ))}
    </nav>
  );
}

export function AppShell({
  username,
  externalUrls,
  children,
}: {
  username: string;
  /** Resueltas en servidor por lib/bridges/links.ts; el cliente no ve process.env. */
  externalUrls: Record<ExternalSystem, string | null>;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);

  /**
   * El drawer guarda la ruta en la que se abrió, y se considera abierto solo
   * mientras siga en ella. Así se cierra solo al navegar —también con el botón
   * atrás del navegador— sin un efecto que llame a setState: se deriva en
   * render, que es lo que React recomienda.
   */
  const [openAt, setOpenAt] = useState<string | null>(null);
  const mobileOpen = openAt === pathname;
  const openMenu = () => setOpenAt(pathname);
  const closeMenu = () => setOpenAt(null);

  const active = activeHref(pathname);
  const primary = allNavItems.filter((i) => i.primary).slice(0, 4);

  return (
    <NavProgressProvider>
      {/* z-[2] para quedar por encima del grano, que va en z-1 (theme.css).
          shell-in: el armazón aparece cuando el splash de la raíz cede el sitio.
          Solo se ejecuta una vez, porque este componente no se remonta al navegar. */}
      <div className="shell-in relative z-[2] flex min-h-dvh">
      <CommandPalette externalUrls={externalUrls} />

      {/* ── Sidebar de escritorio ── */}
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface/80 backdrop-blur md:flex",
          "transition-[width] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none",
          collapsed ? "w-[4.5rem]" : "w-60",
        )}
      >
        <div
          className={cn(
            "flex h-16 shrink-0 items-center gap-1 border-b border-border px-4",
            collapsed && "flex-col justify-center gap-1 px-2",
          )}
        >
          <div className={collapsed ? "" : "min-w-0 flex-1"}>
            <Brand compact={collapsed} />
          </div>
          <button
            onClick={() => writeCollapsed(!collapsed)}
            aria-label={collapsed ? "Expandir barra lateral" : "Contraer barra lateral"}
            title={collapsed ? "Expandir barra lateral" : "Contraer barra lateral"}
            className={cn(
              "grid shrink-0 place-items-center rounded-md text-muted-foreground outline-none",
              "transition-colors duration-150 hover:bg-surface-2 hover:text-foreground",
              "focus-visible:ring-2 focus-visible:ring-accent",
              collapsed ? "size-6" : "size-7",
            )}
          >
            {collapsed ? (
              <ChevronsRight className="size-4" />
            ) : (
              <ChevronsLeft className="size-4" />
            )}
          </button>
        </div>

        <div className="sidebar-scroll-hover flex-1 overflow-y-auto px-3 py-4">
          <NavLinks pathname={pathname} collapsed={collapsed} />
        </div>

        <div className="shrink-0 border-t border-border px-3 py-3">
          <NavLink
            item={settingsItem}
            isActive={settingsItem.href === active}
            collapsed={collapsed}
          />
        </div>
      </aside>

      {/* ── Columna principal ── */}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar username={username} onOpenMenu={() => openMenu()} />

        {/* Sesión de gimnasio en curso: visible desde cualquier página. */}
        <SessionBanner />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 pb-28 sm:px-6 md:pb-14 lg:px-8">
          <PageTransition>{children}</PageTransition>
        </main>

        <footer className="mx-auto w-full max-w-6xl px-4 pb-28 sm:px-6 md:pb-8 lg:px-8">
          <hr className="neon-rule-short mb-4" />
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[0.55rem] uppercase tracking-[0.28em] text-muted-foreground/60">
            <span>RR Nexus · {allNavItems.length} sistemas · sesión de {username}</span>
            <span>mide · decide · repite</span>
          </div>
        </footer>
      </div>

      {/* ── Barra inferior del móvil ── */}
      {/* pb-safe: sin esto, el indicador de inicio del iPhone se come la fila. */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t border-border bg-surface/90 backdrop-blur md:hidden">
        {primary.map((item) => {
          const Icon = item.icon;
          const isActive = item.href === active;
          return (
            <Link
              key={item.href}
              href={item.href}
              style={modStyle(item.colorVar)}
              aria-current={isActive ? "page" : undefined}
              className="flex flex-1 flex-col items-center gap-1 py-2.5 text-[0.58rem] outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <NavIcon spinnerClassName="size-5">
                <Icon className={cn("size-5", isActive ? "text-mod" : "text-muted-foreground")} />
              </NavIcon>
              <span
                className={cn(
                  "font-mono uppercase tracking-[0.12em]",
                  isActive ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
        <button
          onClick={() => openMenu()}
          aria-label="Abrir menú completo"
          className="flex flex-1 flex-col items-center gap-1 py-2.5 text-[0.58rem] text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Menu className="size-5" />
          <span className="font-mono uppercase tracking-[0.12em]">Más</span>
        </button>
      </nav>

      {/* ── Drawer del móvil ── */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            aria-label="Cerrar menú"
            onClick={() => closeMenu()}
            className="absolute inset-0 bg-bg/70 backdrop-blur-sm"
          />
          <div className="rise-in absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col border-r border-border bg-surface">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
              <Brand fit="height" onClick={() => closeMenu()} />
              <button
                onClick={() => closeMenu()}
                aria-label="Cerrar menú"
                className="grid size-9 place-items-center rounded-md text-muted-foreground outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="sidebar-scroll-hover flex-1 overflow-y-auto px-3 py-4">
              <NavLinks pathname={pathname} onNavigate={() => closeMenu()} />
            </div>
            <div className="shrink-0 border-t border-border px-3 py-3">
              <NavLink
                item={settingsItem}
                isActive={settingsItem.href === active}
                onNavigate={() => closeMenu()}
              />
            </div>
          </div>
        </div>
      ) : null}
      </div>
    </NavProgressProvider>
  );
}

function TopBar({
  username,
  onOpenMenu,
}: {
  username: string;
  onOpenMenu: () => void;
}) {
  return (
    /* `pt-safe` es imprescindible en iOS: con `viewport-fit=cover` y la barra de
       estado translúcida, el contenido se dibuja por debajo del reloj y la
       cobertura. En escritorio el inset vale 0 y no cambia nada. */
    <header className="pt-safe sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-bg/80 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <button
        onClick={onOpenMenu}
        aria-label="Abrir menú"
        className="my-2 grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent md:hidden"
      >
        <Menu className="size-5" />
      </button>

      {/* En móvil manda la marca cuadrada, no la horizontal: el logo apaisado a
          la altura de una barra de 56 px queda en 54 px de ancho y se pierde.
          Sin etiqueta de sección: la página ya se presenta con su propia
          cabecera, y repetir el nombre justo encima era decirlo dos veces. */}
      <span className="my-2 flex min-w-0 flex-1 items-center md:hidden">
        <Brand compact />
      </span>

      <span className="my-2 hidden min-w-0 flex-1 md:block" />

      <button
        onClick={openPalette}
        aria-label="Abrir la paleta de comandos"
        className="my-2 hidden shrink-0 items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-muted-foreground outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent sm:flex"
      >
        <span className="font-mono text-[0.6rem] uppercase tracking-[0.2em]">Buscar</span>
        <kbd className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[0.58rem] text-muted-foreground">
          ⌘K
        </kbd>
      </button>

      <ThemeToggle className="my-2" />

      <span className="my-2 shrink-0">
        <UserMenu username={username} />
      </span>
    </header>
  );
}
