import { PlugZap } from "lucide-react";
import Link from "next/link";
import type { NavItem } from "@/components/nav-config";
import { modStyle } from "@/components/patterns/module";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import type { BridgeFailure } from "@/lib/bridges/result";

/**
 * Lo que se ve en la página de un módulo externo cuando su puente no trae datos.
 *
 * Es deliberadamente informativo y no un simple "error": dice el motivo real, qué
 * variables de entorno hacen falta y qué se puede hacer mientras tanto. Un estado
 * de error que no explica nada obliga a ir a leer el código, y eso en una app
 * personal significa no arreglarlo nunca.
 */
export function BridgeUnavailable({
  item,
  failure,
  envKeys,
  note,
}: {
  item: NavItem;
  failure: BridgeFailure;
  /** Variables que hay que rellenar para que el puente funcione. */
  envKeys: string[];
  /** Aviso específico de este puente, si tiene alguna trampa conocida. */
  note?: string;
}) {
  const Icon = item.icon;

  return (
    <section
      style={modStyle(item.colorVar)}
      className="relative overflow-hidden rounded-lg border border-dashed border-border bg-surface"
    >
      <div className="dot-grid mask-fade-b pointer-events-none absolute inset-0 opacity-40" />

      <div className="relative grid gap-8 p-8 sm:p-10 lg:grid-cols-[auto_1fr] lg:gap-12">
        <div className="tint-mod grid size-14 shrink-0 place-items-center rounded-md">
          <Icon className="text-mod size-6" />
        </div>

        <div className="min-w-0">
          <h2 className="font-display text-2xl">
            {failure.reason === "not_configured"
              ? "Puente sin configurar"
              : "El puente no responde"}
          </h2>

          <p className="mt-2 max-w-xl font-editorial text-sm text-muted-foreground">
            {failure.reason === "not_configured" ? (
              <>
                Faltan variables de entorno, así que no hay datos que traer. No se
                muestra ningún número: un cero aquí parecería un saldo real.
              </>
            ) : failure.reason === "network_error" ? (
              <>
                No se ha podido llegar al otro extremo. Si es la API de Render en
                plan gratuito, lo más probable es un arranque en frío: se reintenta
                solo en la siguiente carga.
              </>
            ) : (
              <>
                El otro extremo ha contestado, pero no lo que se esperaba.
                Normalmente significa credenciales que ya no valen.
              </>
            )}
          </p>

          {failure.detail ? (
            <p className="mt-3 font-mono text-[0.62rem] uppercase tracking-[0.14em] text-danger">
              {failure.detail}
            </p>
          ) : null}

          <div className="mt-7">
            <Eyebrow rule={false}>Variables necesarias</Eyebrow>
            <ul className="mt-2.5 flex flex-wrap gap-2">
              {envKeys.map((key) => (
                <li
                  key={key}
                  className="rounded border border-border bg-surface-2 px-2 py-1 font-mono text-[0.62rem] tracking-[0.06em] text-muted-foreground"
                >
                  {key}
                </li>
              ))}
            </ul>
          </div>

          {note ? (
            <p className="mt-5 max-w-xl border-l-2 border-border pl-4 font-editorial text-xs text-muted-foreground">
              {note}
            </p>
          ) : null}

          <Link
            href="/ajustes"
            className="mt-7 inline-flex items-center gap-2 rounded-md border border-border px-3.5 py-2 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-foreground outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-accent/60 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
          >
            <PlugZap className="size-3.5" />
            Ver el estado de los puentes
          </Link>
        </div>
      </div>
    </section>
  );
}
