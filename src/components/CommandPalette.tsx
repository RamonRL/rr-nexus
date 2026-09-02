"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { Command } from "cmdk";
import { ArrowUpRight, CornerDownLeft, Search } from "lucide-react";
import {
  allRoutes,
  type ExternalSystem,
  navGroups,
  settingsItem,
} from "@/components/nav-config";
import { PendingReporter } from "@/components/NavProgress";
import { modStyle } from "@/components/patterns/module";

/**
 * La paleta de comandos. En una app que se llama Nexus y tiene trece módulos, es
 * la forma natural de moverse: se escribe a dónde vas y ya está.
 *
 * Abre con ⌘K / Ctrl+K en cualquier sitio, o con el botón de la barra superior.
 * El canal entre los dos es un evento del window, así que la barra no necesita
 * conocer el estado de la paleta ni al revés.
 */
const OPEN_EVENT = "rr-palette";

/** La llama la barra superior. Vive aquí para que el nombre del evento no se duplique. */
export function openPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

/**
 * Accesos directos con intención. Todavía navegan en vez de abrir un formulario
 * en sitio — cuando cada módulo tenga su acción rápida real, se conectan aquí.
 */
const QUICK_ACTIONS: { label: string; href: string; colorVar: string; hint: string }[] = [
  {
    label: "Marcar los hábitos de hoy",
    href: "/habitos",
    colorVar: "--module-habitos",
    hint: "Hábitos",
  },
  {
    label: "Registrar el peso de hoy",
    href: "/salud",
    colorVar: "--module-salud",
    hint: "Salud",
  },
  {
    label: "Apuntar una entrada en el diario",
    // Con el parámetro, la caja de escribir se enfoca al llegar. Sin él, entrar
    // a leer no abre el teclado del móvil.
    href: "/diario?escribir=1",
    colorVar: "--module-diario",
    hint: "Diario",
  },
  {
    label: "Ver el resumen de patrimonio",
    href: "/finanzas",
    colorVar: "--module-finanzas",
    hint: "Finanzas",
  },
];

const EXTERNAL_LABEL: Record<ExternalSystem, string> = {
  "rr-finance": "rr-finance",
  "rr-academy": "rr-academy",
  "rr-coworker": "rr-coworker",
};

export function CommandPalette({
  externalUrls = { "rr-finance": null, "rr-academy": null, "rr-coworker": null },
}: {
  externalUrls?: Record<ExternalSystem, string | null>;
}) {
  const router = useRouter();
  const [navigating, startNav] = useTransition();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    }
    function onOpen() {
      setOpen(true);
    }
    document.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  /**
   * La paleta navega con router.push y por tanto es invisible a useLinkStatus.
   * Envolverlo en una transición da el estado pendiente que se reporta al mismo
   * canal que los enlaces, para que el velo del contenido también se entere.
   */
  const go = useCallback(
    (href: string) => {
      setOpen(false);
      startNav(() => router.push(href));
    },
    [router, startNav],
  );

  const openExternal = useCallback((url: string) => {
    setOpen(false);
    window.open(url, "_blank", "noopener,noreferrer");
  }, []);

  const externals = allRoutes.filter(
    (i) => i.external && externalUrls[i.external],
  );

  return (
    <>
      {/* Fuera del diálogo a propósito: la paleta se cierra antes de navegar, y
          dentro el reporter se desmontaría con ella sin llegar a avisar. */}
      <PendingReporter pending={navigating} />

    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Paleta de comandos"
      overlayClassName="fixed inset-0 z-50 bg-bg/75 backdrop-blur-sm"
      contentClassName="fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-lg border border-border bg-surface shadow-[var(--shadow-elev-2)] outline-none"
    >
      <div className="flex items-center gap-3 border-b border-border px-4">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <Command.Input
          autoFocus
          placeholder="Ir a un módulo o hacer algo…"
          className="w-full bg-transparent py-4 text-foreground outline-none placeholder:text-muted-foreground"
        />
        <kbd className="shrink-0 rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[0.55rem] uppercase tracking-[0.1em] text-muted-foreground">
          Esc
        </kbd>
      </div>

      <Command.List className="sidebar-scroll-hover max-h-[min(24rem,60vh)] overflow-y-auto p-2">
        <Command.Empty className="dot-grid m-1 rounded-md px-4 py-10 text-center">
          <p className="font-display text-xl">Sin resultados</p>
          <p className="mt-1 font-editorial text-sm text-muted-foreground">
            Ningún módulo ni acción coincide con eso.
          </p>
        </Command.Empty>

        {/* Navegación, en los mismos grupos que el sidebar: la paleta no inventa
            una organización distinta de la que ya está aprendida. */}
        {navGroups.map((group, i) => (
          <Command.Group
            key={group.eyebrow || `grupo-${i}`}
            heading={group.eyebrow || "Panel"}
            className="mb-1 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[0.55rem] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.3em] [&_[cmdk-group-heading]]:text-muted-foreground/70"
          >
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <Item
                  key={item.href}
                  colorVar={item.colorVar}
                  keywords={[item.eyebrow, item.blurb]}
                  onSelect={() => go(item.href)}
                >
                  <Icon className="text-mod size-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  <span className="shrink-0 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground/60">
                    {item.eyebrow}
                  </span>
                </Item>
              );
            })}
          </Command.Group>
        ))}

        <Command.Group
          heading="Acciones"
          className="mb-1 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[0.55rem] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.3em] [&_[cmdk-group-heading]]:text-muted-foreground/70"
        >
          {QUICK_ACTIONS.map((action) => (
            <Item
              key={action.label}
              colorVar={action.colorVar}
              keywords={[action.hint]}
              onSelect={() => go(action.href)}
            >
              <CornerDownLeft className="text-mod size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{action.label}</span>
              <span className="shrink-0 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground/60">
                {action.hint}
              </span>
            </Item>
          ))}
          <Item
            colorVar={settingsItem.colorVar}
            keywords={["puentes", "sesión", "instalar"]}
            onSelect={() => go(settingsItem.href)}
          >
            <settingsItem.icon className="text-mod size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">Ajustes del sistema</span>
          </Item>
        </Command.Group>

        {externals.length > 0 ? (
          <Command.Group
            heading="Abrir fuera"
            className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[0.55rem] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.3em] [&_[cmdk-group-heading]]:text-muted-foreground/70"
          >
            {externals.map((item) => {
              const url = externalUrls[item.external!]!;
              return (
                <Item
                  key={`ext-${item.href}`}
                  colorVar={item.colorVar}
                  keywords={[EXTERNAL_LABEL[item.external!], "externo", "abrir"]}
                  onSelect={() => openExternal(url)}
                >
                  <ArrowUpRight className="text-mod size-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">
                    Abrir {EXTERNAL_LABEL[item.external!]}
                  </span>
                  <span className="shrink-0 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground/60">
                    Pestaña nueva
                  </span>
                </Item>
              );
            })}
          </Command.Group>
        ) : null}
      </Command.List>
    </Command.Dialog>
    </>
  );
}

/** Fila de la paleta. El hue del módulo llega por --mod y solo tiñe el icono. */
function Item({
  colorVar,
  keywords,
  onSelect,
  children,
}: {
  colorVar: string;
  keywords?: (string | undefined)[];
  onSelect: () => void;
  children: React.ReactNode;
}) {
  return (
    <Command.Item
      onSelect={onSelect}
      keywords={keywords?.filter((k): k is string => Boolean(k))}
      style={modStyle(colorVar)}
      className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 font-sans text-sm text-muted-foreground outline-none data-[selected=true]:bg-surface-2 data-[selected=true]:text-foreground"
    >
      {children}
    </Command.Item>
  );
}
