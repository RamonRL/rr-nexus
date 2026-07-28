import type { Metadata } from "next";
import Image from "next/image";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import logoImg from "@/assets/brand/logo.png";
import { PageHeader } from "@/rr-design/components/PageHeader";

export const metadata: Metadata = {
  title: "Instalar",
  description: "Cómo poner RR Nexus en la pantalla de inicio.",
};

const PLATFORMS: { label: string; steps: string[] }[] = [
  {
    label: "iPhone · iPad",
    steps: [
      "Abre esta página en Safari (Chrome en iOS no puede instalar apps).",
      "Toca el botón de compartir, el cuadrado con la flecha hacia arriba.",
      "Baja hasta «Añadir a pantalla de inicio» y confirma.",
    ],
  },
  {
    label: "Android",
    steps: [
      "Abre esta página en Chrome.",
      "Menú de tres puntos arriba a la derecha.",
      "«Instalar aplicación» o «Añadir a pantalla de inicio».",
    ],
  },
  {
    label: "Escritorio",
    steps: [
      "En Chrome o Edge, mira el icono de instalar en la barra de direcciones.",
      "Si no aparece, está en el menú de tres puntos, en «Instalar».",
      "Se abre en su propia ventana, sin pestañas ni barra del navegador.",
    ],
  },
];

export default function InstalarPage() {
  return (
    <div className="flex flex-col gap-12">
      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-10 sm:px-10 sm:py-14">
        <div className="dot-grid mask-fade-b pointer-events-none absolute inset-0 -z-10 opacity-40" />
        <div className="flex flex-wrap items-end justify-between gap-8">
          <PageHeader
            eyebrow="Aplicación"
            title="Instalar"
            description="En el móvil, Nexus tiene sentido como app: se abre a pantalla completa, sin barra de navegador, y aparece entre las demás. No hace falta ninguna tienda."
            className="min-w-0 flex-1"
          />
          <Image
            src={logoImg}
            alt=""
            aria-hidden
            sizes="112px"
            className="glow-logo hidden size-28 w-auto shrink-0 sm:block"
          />
        </div>
      </section>

      <section className="flex flex-col gap-8">
        <Eyebrow>Según el dispositivo</Eyebrow>

        <div className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {PLATFORMS.map((platform) => (
            <div
              key={platform.label}
              className="grid gap-4 p-6 sm:grid-cols-[11rem_1fr] sm:gap-8 sm:p-7"
            >
              <h2 className="font-mono text-[0.62rem] uppercase tracking-[0.28em] text-accent">
                {platform.label}
              </h2>
              <ol className="flex flex-col gap-3">
                {platform.steps.map((step, i) => (
                  <li key={step} className="flex gap-3">
                    <span className="tabular shrink-0 font-mono text-[0.7rem] text-muted-foreground/60">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="font-editorial text-sm leading-snug text-foreground/85">
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      <section className="halftone relative overflow-hidden rounded-lg border border-dashed border-border bg-surface p-6 sm:p-7">
        <div className="relative">
          <Eyebrow tone="accent">Letra pequeña</Eyebrow>
          <p className="mt-3 max-w-2xl font-editorial text-sm text-muted-foreground">
            Instalada, la app sigue necesitando conexión: todavía no hay modo sin
            red. La sesión dura 30 días, así que en el móvil no habrá que
            identificarse cada vez.
          </p>
        </div>
      </section>
    </div>
  );
}
