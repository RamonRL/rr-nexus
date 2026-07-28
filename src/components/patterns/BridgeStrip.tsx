import Link from "next/link";
import { ArrowUpRight, PlugZap } from "lucide-react";
import type { NavItem } from "@/components/nav-config";
import { modStyle } from "@/components/patterns/module";
import { StatusPill } from "@/components/patterns/StatusPill";
import { cn } from "@/rr-design/components/cn";

/** Motivo por el que un puente no trae datos. Refleja el contrato de lib/bridges. */
export type BridgeState =
  | { kind: "ok" }
  | { kind: "not_configured" }
  | { kind: "local_only" }
  | { kind: "error"; reason: string };

export type BridgeStat = { label: string; value: string; tone?: "up" | "down" };

/**
 * Tira ancha de un sistema externo. Horizontal a propósito: tres tarjetas
 * cuadradas iguales en fila son el anti-patrón número uno de la doctrina, y
 * además estos tres sistemas no son intercambiables — cada uno trae datos de
 * distinta naturaleza.
 *
 * Cuando no hay datos no se finge nada: borde discontinuo, el motivo real y
 * dónde arreglarlo.
 */
export function BridgeStrip({
  item,
  href,
  state,
  stats = [],
  className,
}: {
  item: NavItem;
  /** URL de la app externa, resuelta en servidor desde el entorno. */
  href: string | null;
  state: BridgeState;
  stats?: BridgeStat[];
  className?: string;
}) {
  const Icon = item.icon;
  const connected = state.kind === "ok";

  return (
    <article
      style={modStyle(item.colorVar)}
      className={cn(
        "group relative overflow-hidden rounded-lg bg-surface",
        connected ? "border border-border" : "border border-dashed border-border",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn("bg-mod absolute inset-y-0 left-0 w-0.5", !connected && "opacity-40")}
      />

      {/* Cabecera: identidad del sistema y estado del puente. */}
      <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-2 py-2 pl-5 pr-4">
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon className={cn("text-mod size-4 shrink-0", !connected && "opacity-60")} />
          <span className="truncate font-mono text-[0.68rem] uppercase tracking-[0.22em] text-foreground">
            {item.label}
          </span>
          <span className="hidden shrink-0 font-mono text-[0.6rem] tracking-[0.14em] text-muted-foreground/70 sm:inline">
            {item.external}
          </span>
        </span>
        <BridgeStatus state={state} />
      </div>

      {/* Cuerpo: cifras vivas, o el motivo honesto de que no las haya. */}
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 py-4 pl-5 pr-4">
        {connected && stats.length > 0 ? (
          <dl className="flex flex-wrap items-end gap-x-8 gap-y-3">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col gap-1">
                <dt className="font-mono text-[0.55rem] uppercase tracking-[0.28em] text-muted-foreground">
                  {s.label}
                </dt>
                <dd
                  className={cn(
                    "tabular font-display text-2xl leading-none",
                    s.tone === "up" && "text-success",
                    s.tone === "down" && "text-danger",
                  )}
                >
                  {s.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="max-w-md font-editorial text-sm text-muted-foreground">
            <BridgeExplanation state={state} label={item.label} />
          </p>
        )}

        <div className="flex shrink-0 items-center gap-4">
          {!connected && state.kind !== "local_only" ? (
            <Link
              href="/ajustes"
              className="inline-flex items-center gap-1.5 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
            >
              <PlugZap className="size-3.5" />
              Configurar
            </Link>
          ) : null}

          <Link
            href={item.href}
            className="inline-flex items-center gap-1.5 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
          >
            Detalle
          </Link>

          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-foreground outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-accent/60 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
            >
              Abrir
              <ArrowUpRight className="size-3.5" />
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function BridgeStatus({ state }: { state: BridgeState }) {
  switch (state.kind) {
    case "ok":
      return <StatusPill label="Conectado" tone="success" live />;
    case "not_configured":
      return <StatusPill label="Sin conectar" tone="muted" />;
    case "local_only":
      return <StatusPill label="Solo local" tone="highlight" />;
    case "error":
      return <StatusPill label="Sin respuesta" tone="danger" />;
  }
}

function BridgeExplanation({ state, label }: { state: BridgeState; label: string }) {
  switch (state.kind) {
    case "not_configured":
      return (
        <>
          Faltan las variables de entorno del puente con {label}. Mientras no
          estén, aquí no se inventa ninguna cifra.
        </>
      );
    case "local_only":
      return (
        <>
          Esta app todavía vive solo en local, así que no hay puente de datos
          posible: solo el enlace. Cuando se despliegue, aparecerán las cifras.
        </>
      );
    case "error":
      return (
        <>
          El puente responde mal ({state.reason}). Puede ser un arranque en frío
          del servidor; se reintenta en la próxima carga.
        </>
      );
    case "ok":
      return <>Conectado, pero sin datos que mostrar todavía.</>;
  }
}
