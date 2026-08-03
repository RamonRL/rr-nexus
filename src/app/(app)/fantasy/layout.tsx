import { moduleByHref } from "@/components/nav-config";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { SubTabs } from "@/components/fantasy/SubTabs";
import { getFantasySync } from "@/db/fantasy-queries";
import { isFantasyConfigured } from "@/lib/bridges/fantasy";

const MODULE = moduleByHref("/fantasy");

/**
 * El armazón de Fantasy: la cabecera del módulo, las subsecciones y el sello de
 * cuándo se capturó por última vez.
 *
 * El sello no es un adorno. Todo lo que se ve en este módulo es una fotografía
 * con fecha, no un dato en vivo: decir cuándo se tomó es la diferencia entre una
 * herramienta honesta y una que aparenta saber más de lo que sabe.
 */
export default async function FantasyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sync, configured] = [await getFantasySync(), isFantasyConfigured()];
  const last = sync.reduce((max, s) => Math.max(max, s.syncedAt), 0);
  const failing = sync.filter((s) => !s.ok);

  return (
    <div className="flex flex-col gap-8">
      <ModuleHeader
        item={MODULE}
        actions={
          last > 0 ? (
            <span className="hidden font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground sm:inline">
              Capturado {relative(last)}
            </span>
          ) : null
        }
      />

      <SubTabs />

      {!configured ? (
        <p className="rounded-lg border border-border bg-surface px-5 py-4 font-editorial text-sm text-muted-foreground">
          El puente con LaLiga Fantasy está sin configurar, así que aquí solo hay
          datos públicos del juego. Faltan{" "}
          <span className="font-mono text-xs">FANTASY_EMAIL</span> y{" "}
          <span className="font-mono text-xs">FANTASY_PASSWORD</span> en el entorno.
        </p>
      ) : failing.length > 0 ? (
        <p className="rounded-lg border border-warning/40 bg-surface px-5 py-4 font-editorial text-sm text-muted-foreground">
          La última captura falló en{" "}
          <span className="text-warning">{failing.map((f) => f.kind).join(", ")}</span>. Lo
          que se ve debajo es de antes, no de ahora.
        </p>
      ) : null}

      {children}
    </div>
  );
}

/** "hace 12 min", "hace 3 h", "hace 2 d". */
function relative(epochSec: number): string {
  const diff = Math.floor(Date.now() / 1000) - epochSec;
  if (diff < 90) return "ahora mismo";
  const min = Math.round(diff / 60);
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} d`;
}
