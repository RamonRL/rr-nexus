import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ArticleBody } from "@/components/el-plan/ArticleBody";
import { planAreaBySlug, planAreas } from "@/components/el-plan/areas";
import { LevelLadder } from "@/components/el-plan/LevelLadder";
import { RatioBars } from "@/components/el-plan/RatioBars";
import { modStyle } from "@/components/patterns/module";

export function generateStaticParams() {
  return planAreas.map((a) => ({ area: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ area: string }>;
}): Promise<Metadata> {
  const { area } = await params;
  const info = planAreaBySlug(area);
  return { title: info ? `${info.title} · El Plan` : "El Plan" };
}

/**
 * Los visuales que acompañan a un artículo concreto. Van antes de la prosa,
 * como un resumen de un vistazo — el detalle con sus fuentes está en el
 * markdown de debajo. No todas las áreas necesitan uno.
 */
function AreaVisual({ slug }: { slug: string }) {
  if (slug === "aleman") {
    return <LevelLadder className="mb-2" />;
  }
  if (slug === "vivienda") {
    return (
      <RatioBars
        className="mb-2"
        unit="%"
        max={3.2}
        threshold={{ value: 1, label: "1% — umbral técnico de escasez" }}
        items={[
          { label: "Ginebra", value: 0.34, display: "0,34" },
          { label: "Zug", value: 0.42, display: "0,42" },
          { label: "Berna", value: 0.4, display: "0,4" },
          { label: "Zúrich", value: 0.5, display: "0,48-0,52" },
          { label: "Lausana/Vaud", value: 0.5, display: "0,5" },
          { label: "Basilea", value: 0.8, display: "0,8" },
        ]}
      />
    );
  }
  if (slug === "finanzas") {
    return (
      <RatioBars
        className="mb-2"
        unit="%"
        max={45}
        items={[
          { label: "Zug", value: 22, display: "~22" },
          { label: "Zúrich", value: 30, display: "media-alta" },
          { label: "Basilea", value: 35, display: "alta" },
          { label: "Berna", value: 41, display: "~41" },
          { label: "Vaud", value: 41.5, display: "~41,5" },
          { label: "Ginebra", value: 43, display: "~43" },
        ]}
      />
    );
  }
  return null;
}

export default async function PlanAreaPage({
  params,
}: {
  params: Promise<{ area: string }>;
}) {
  const { area } = await params;
  const info = planAreaBySlug(area);
  if (!info) notFound();

  const filePath = path.join(process.cwd(), "src/content/el-plan", `${area}.md`);
  const content = await readFile(filePath, "utf-8");
  const Icon = info.icon;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link
          href="/el-plan"
          className="inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft className="size-3.5" />
          El Plan
        </Link>

        <div
          style={modStyle("--module-el-plan")}
          className="mt-4 flex items-center gap-3"
        >
          <div className="tint-mod grid size-11 shrink-0 place-items-center rounded-md">
            <Icon className="text-mod size-5" />
          </div>
          <div>
            <p className="font-mono text-[0.58rem] uppercase tracking-[0.24em] text-muted-foreground">
              {info.eyebrow}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl">{info.title}</h1>
          </div>
        </div>
        <p className="mt-3 max-w-2xl font-editorial text-sm text-muted-foreground">
          {info.summary}
        </p>
      </div>

      <AreaVisual slug={area} />

      <ArticleBody>{content}</ArticleBody>
    </div>
  );
}
