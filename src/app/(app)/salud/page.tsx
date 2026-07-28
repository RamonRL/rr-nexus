import type { Metadata } from "next";
import { TrendingDown, TrendingUp } from "lucide-react";
import { moduleByHref } from "@/components/nav-config";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { RoadmapEmptyState } from "@/components/patterns/RoadmapEmptyState";
import { StatNumber } from "@/components/patterns/StatNumber";
import { getBodyHistory, getBodySummary } from "@/db/queries";
import { today } from "@/lib/today";
import { cn } from "@/rr-design/components/cn";

const MODULE = moduleByHref("/salud");

export const metadata: Metadata = {
  title: "Salud",
  description: MODULE.blurb,
};

export default async function SaludPage() {
  const day = today();
  const [summary, history] = await Promise.all([
    getBodySummary(day),
    getBodyHistory(day),
  ]);

  const weighed = history.filter(
    (r): r is (typeof history)[number] & { weightKg: number } => r.weightKg !== null,
  );
  const min = weighed.length ? Math.min(...weighed.map((r) => r.weightKg)) : 0;
  const max = weighed.length ? Math.max(...weighed.map((r) => r.weightKg)) : 0;

  return (
    <div className="flex flex-col gap-12">
      <ModuleHeader item={MODULE} />

      {weighed.length === 0 ? (
        <RoadmapEmptyState item={MODULE} planned={PLANNED} />
      ) : (
        <>
          <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
            <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
            <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
              <StatNumber
                value={summary.latestWeight?.toFixed(1) ?? "—"}
                label="Último peso (kg)"
                sub={summary.latestDate ?? undefined}
                tone="accent"
                glow
              />
              <div className="flex flex-col gap-1">
                <span className="font-mono text-[0.6rem] uppercase tracking-[0.28em] text-muted-foreground">
                  Tendencia
                </span>
                <span
                  className={cn(
                    "flex items-center gap-2 font-display text-5xl leading-none",
                    summary.direction === "baja" && "text-success",
                    summary.direction === "sube" && "text-warning",
                  )}
                >
                  {summary.direction === "baja" ? (
                    <TrendingDown className="size-9" />
                  ) : summary.direction === "sube" ? (
                    <TrendingUp className="size-9" />
                  ) : null}
                  <span className="tabular">
                    {summary.delta >= 0 ? "+" : ""}
                    {summary.delta.toFixed(1)}
                  </span>
                </span>
                <span className="font-editorial text-xs text-muted-foreground">
                  {summary.direction === "estable"
                    ? "Estable en los últimos dos meses"
                    : `Media de la segunda mitad frente a la primera`}
                </span>
              </div>
              <StatNumber
                value={`${min.toFixed(1)}–${max.toFixed(1)}`}
                label="Rango del periodo"
                sub={`${weighed.length} pesajes`}
              />
            </div>
          </section>

          <section className="flex flex-col gap-4">
            <Eyebrow>Registro</Eyebrow>
            <p className="max-w-2xl font-editorial text-sm text-muted-foreground">
              Solo lectura por ahora: los datos están sembrados. Registrar desde
              aquí es lo siguiente que toca.
            </p>
            <div className="overflow-hidden rounded-lg border border-border bg-surface">
              <div className="grid grid-cols-[1fr_auto_auto_auto] gap-3 border-b border-border bg-surface-2 px-4 py-2 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                <span>Fecha</span>
                <span className="w-16 text-right">Peso</span>
                <span className="w-16 text-right">Sueño</span>
                <span className="w-14 text-right">Pulso</span>
              </div>
              <div className="divide-y divide-border/60">
                {history.slice(0, 20).map((row) => (
                  <div
                    key={row.date}
                    className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-3 px-4 py-2.5"
                  >
                    <span className="tabular font-mono text-xs text-muted-foreground">
                      {row.date}
                    </span>
                    <span className="tabular w-16 text-right font-display text-base leading-none">
                      {row.weightKg?.toFixed(1) ?? "—"}
                    </span>
                    <span className="tabular w-16 text-right font-mono text-xs text-muted-foreground">
                      {row.sleepHours ? `${row.sleepHours} h` : "—"}
                    </span>
                    <span className="tabular w-14 text-right font-mono text-xs text-muted-foreground">
                      {row.restingHr ?? "—"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-4">
            <Eyebrow>Lo que falta</Eyebrow>
            <RoadmapEmptyState item={MODULE} planned={PLANNED} />
          </section>
        </>
      )}
    </div>
  );
}

const PLANNED = [
  "Registrar peso, sueño y pulso desde la propia página",
  "Gráfica de peso con media móvil de siete días",
  "Medidas corporales: cintura, pecho, brazo",
  "Analíticas médicas con sus valores de referencia",
  "Enganchar el sueño con la adherencia de los hábitos",
  "Importar desde el reloj, si algún día expone algo usable",
];
