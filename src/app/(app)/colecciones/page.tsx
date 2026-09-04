import type { Metadata } from "next";
import Link from "next/link";
import { Library } from "lucide-react";
import { moduleByHref } from "@/components/nav-config";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { ProgressMeter } from "@/components/patterns/ProgressMeter";
import { getCollections } from "@/db/collection-queries";
import { EmptyState } from "@/rr-design/components/EmptyState";
import { cn } from "@/rr-design/components/cn";

const MODULE = moduleByHref("/colecciones");

export const metadata: Metadata = {
  title: "Colecciones",
  description: MODULE.blurb,
};

/**
 * La estantería.
 *
 * Con una sola colección es una pantalla corta, y ese es el punto: cuando llegue
 * la segunda no hay que rediseñar nada, solo aparece otra tarjeta.
 */
export default async function ColeccionesPage() {
  const items = await getCollections();

  return (
    <div className="flex flex-col gap-8">
      <ModuleHeader item={MODULE} />

      {items.length === 0 ? (
        <EmptyState
          icon={<Library className="size-5" />}
          title="Ninguna colección todavía"
          description="Las colecciones se siembran desde su checklist oficial en PDF. En cuanto haya una, aquí estará con su progreso."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((c) => (
            <Link
              key={c.id}
              href={`/colecciones/${c.slug}`}
              className={cn(
                "group flex flex-col gap-3 rounded-lg border border-border bg-surface p-5 outline-none",
                "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
                "hover:border-accent/50 focus-visible:ring-2 focus-visible:ring-accent",
              )}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                  {c.publisher ?? "Álbum"} · {c.season ?? ""}
                </span>
                <span className="tabular font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground">
                  {c.have}/{c.total}
                </span>
              </div>

              <h2 className="font-display text-2xl leading-tight">{c.name}</h2>

              <ProgressMeter done={c.have} total={c.total} showLabel />

              <p className="font-editorial text-sm text-muted-foreground">
                {c.total - c.have === 0
                  ? "Completa. Bien hecho."
                  : `Te faltan ${c.total - c.have} cromos.`}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
