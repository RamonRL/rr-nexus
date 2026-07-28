import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { moduleByHref } from "@/components/nav-config";
import { BridgeUnavailable } from "@/components/patterns/BridgeUnavailable";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { ProgressMeter } from "@/components/patterns/ProgressMeter";
import { StatNumber } from "@/components/patterns/StatNumber";
import { StatusPill } from "@/components/patterns/StatusPill";
import { externalLinks } from "@/lib/bridges/links";
import {
  type AcademyCourse,
  fetchAcademyProgress,
  summarizeAcademy,
} from "@/lib/bridges/rr-academy";

const MODULE = moduleByHref("/formacion");

export const metadata: Metadata = {
  title: "Formación",
  description: MODULE.blurb,
};

export default async function FormacionPage() {
  const academy = await fetchAcademyProgress();
  const href = externalLinks()["rr-academy"];

  return (
    <div className="flex flex-col gap-12">
      <ModuleHeader
        item={MODULE}
        actions={
          href ? (
            <a
              href={href}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-foreground outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-accent/60 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
            >
              Abrir rr-academy
              <ArrowUpRight className="size-3.5" />
            </a>
          ) : null
        }
      />

      {!academy.ok ? (
        <BridgeUnavailable
          item={MODULE}
          failure={academy}
          envKeys={["RR_ACADEMY_URL", "RR_ACADEMY_PROGRESS_TOKEN"]}
          note="El token tiene que coincidir con el PROGRESS_API_TOKEN de la instancia de rr-academy a la que apunta la URL. El de la desplegada en Vercel y el de desarrollo pueden ser distintos."
        />
      ) : (
        <FormacionContent courses={academy.courses} baseUrl={href} />
      )}
    </div>
  );
}

function FormacionContent({
  courses,
  baseUrl,
}: {
  courses: AcademyCourse[];
  baseUrl: string | null;
}) {
  const summary = summarizeAcademy(courses);

  // Empezados primero y por progreso descendente: lo que está a punto de caer
  // arriba. Lo que no se ha tocado, al final.
  const sorted = [...courses].sort((a, b) => {
    const aStarted = a.done > 0 ? 1 : 0;
    const bStarted = b.done > 0 ? 1 : 0;
    if (aStarted !== bStarted) return bStarted - aStarted;
    return b.pct - a.pct;
  });

  return (
    <>
      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
        <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
        <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
          <StatNumber
            value={`${summary.pct}%`}
            label="Del catálogo completado"
            sub={`${summary.courses} cursos en total`}
            tone="accent"
            glow
          />
          <StatNumber value={summary.inProgress} label="En curso" />
          <StatNumber value={summary.finished} label="Terminados" tone="success" />
        </div>

        {summary.next ? (
          <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-border pt-6">
            <div className="min-w-0">
              <Eyebrow tone="accent">Lo siguiente</Eyebrow>
              <p className="mt-2 font-display text-2xl">{summary.next.title}</p>
              <p className="mt-1 font-editorial text-sm text-muted-foreground">
                Va por el {summary.next.pct}%. Es el que cuesta menos cerrar.
              </p>
            </div>
            {baseUrl ? (
              <a
                href={`${baseUrl}${summary.next.href}`}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-primary px-4 py-2 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-primary-foreground shadow-accent outline-none transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:-translate-y-px focus-visible:ring-2 focus-visible:ring-accent"
              >
                Continuar
                <ArrowUpRight className="size-3.5" />
              </a>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-4">
        <Eyebrow>Catálogo · {courses.length}</Eyebrow>
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          <div className="divide-y divide-border/60">
            {sorted.map((course) => {
              const complete = course.total > 0 && course.done >= course.total;
              return (
                <div key={course.slug} className="grid gap-3 p-4 sm:grid-cols-[1fr_11rem] sm:gap-6">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h2 className="min-w-0 font-display text-lg leading-tight">
                        {course.title}
                      </h2>
                      {complete ? (
                        <StatusPill label="Completado" tone="success" />
                      ) : course.done > 0 ? (
                        <StatusPill label="En curso" tone="accent" />
                      ) : null}
                    </div>
                    <p className="mt-1 flex flex-wrap gap-x-3 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground/70">
                      <span>{course.topic}</span>
                      <span>{course.level}</span>
                      <span>{course.estimatedHours} h</span>
                    </p>
                  </div>
                  <div className="sm:pt-1">
                    <ProgressMeter done={course.done} total={course.total} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="halftone relative overflow-hidden rounded-lg border border-dashed border-border p-6">
        <div className="relative">
          <Eyebrow tone="accent">De dónde sale esto</Eyebrow>
          <p className="mt-3 max-w-2xl font-editorial text-sm text-muted-foreground">
            De <strong className="font-semibold text-foreground">/api/public/progress</strong>{" "}
            de rr-academy, el endpoint de solo lectura con bearer token que ya
            existía. El contenido de los cursos vive allí; aquí solo se ve por
            dónde iba.
          </p>
        </div>
      </section>
    </>
  );
}
