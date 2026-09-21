import type { Metadata } from "next";
import Link from "next/link";
import { moduleByHref } from "@/components/nav-config";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { modStyle } from "@/components/patterns/module";
import { planAreas } from "@/components/el-plan/areas";
import { PlanTimeline } from "@/components/el-plan/PlanTimeline";
import { cn } from "@/rr-design/components/cn";

const MODULE = moduleByHref("/el-plan");

export const metadata: Metadata = {
  title: "El Plan",
  description: MODULE.blurb,
};

/**
 * El Plan no es un roadmap del módulo — el módulo ya está construido. Es el
 * hub de seis artículos investigados, cada uno con sus fuentes, sobre la
 * mudanza a Suiza. Sigue el patrón de lista de Viajes: portada corta, el
 * trabajo real está en cada área.
 */
export default function ElPlanPage() {
  return (
    <div style={modStyle(MODULE.colorVar)} className="flex flex-col gap-10">
      <ModuleHeader item={MODULE} />

      <section className="flex flex-col gap-4">
        <Eyebrow>Cronograma</Eyebrow>
        <PlanTimeline />
      </section>

      <section className="flex flex-col gap-4">
        <Eyebrow>Las seis áreas</Eyebrow>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {planAreas.map((area) => {
            const Icon = area.icon;
            return (
              <Link
                key={area.slug}
                href={`/el-plan/${area.slug}`}
                className={cn(
                  "flex flex-col gap-3 rounded-lg border border-border bg-surface p-5 outline-none",
                  "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
                  "hover:border-accent/50 focus-visible:ring-2 focus-visible:ring-accent",
                )}
              >
                <div className="tint-mod grid size-9 shrink-0 place-items-center rounded-md">
                  <Icon className="text-mod size-5" />
                </div>
                <div>
                  <span className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                    {area.eyebrow}
                  </span>
                  <h2 className="font-display text-xl leading-tight">{area.title}</h2>
                </div>
                <p className="font-editorial text-sm text-muted-foreground">
                  {area.summary}
                </p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
