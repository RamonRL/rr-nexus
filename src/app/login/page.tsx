import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import hlogoImg from "@/assets/brand/hlogo.png";
import { LoginForm } from "@/components/LoginForm";
import { activeItem, moduleItems } from "@/components/nav-config";
import { getCurrentUser } from "@/lib/auth-server";

export const metadata: Metadata = {
  title: "Acceso",
  description: "Identifícate para entrar en RR Nexus.",
};

/** Solo se aceptan rutas internas: `//evil.com` sería un open redirect. */
function safePath(from: string | undefined): string {
  if (!from || !from.startsWith("/") || from.startsWith("//")) return "/";
  return from;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  // Si ya hay sesión, esta pantalla no tiene nada que hacer.
  if (await getCurrentUser()) redirect("/");

  const { from } = await searchParams;
  const target = safePath(from);
  const wanted = target === "/" ? null : activeItem(target);

  // Ticker de sistemas, duplicado: `.marquee` desplaza -50%, así el bucle cierra.
  const systems = moduleItems.map((m) => m.label);
  const ticker = [...systems, ...systems];

  return (
    <div className="relative z-10 grid min-h-dvh grid-cols-1 lg:grid-cols-[1.1fr_1fr]">
      {/* ── Panel de marca ──────────────────────────────────────────────────
          El logo ya trae su tagline y sus reglas de neón, así que aquí no se
          repite ninguna de las dos: se le da aire y se deja hablar. */}
      <section className="relative isolate flex flex-col justify-between overflow-hidden border-b border-border lg:border-b-0 lg:border-r">
        <div className="spotlight pointer-events-none absolute inset-0 -z-10" />
        <div className="dot-grid mask-fade-radial pointer-events-none absolute inset-0 -z-10 opacity-60" />

        <div className="flex flex-1 flex-col justify-center px-8 py-12 sm:px-14 sm:py-16 lg:px-16">
          <Image
            src={hlogoImg}
            alt="RR Nexus"
            priority
            sizes="(min-width: 1024px) 520px, 80vw"
            className="glow-logo h-auto w-full max-w-[300px] sm:max-w-[380px] lg:max-w-[520px]"
          />
          <p className="mt-8 max-w-md font-editorial text-muted-foreground">
            Un solo sitio para llevar el control de{" "}
            <strong className="font-semibold text-foreground">todo</strong>:
            finanzas, formación, trabajo, cuerpo, mente y vida. Lo que antes
            estaba en cinco apps y tres cuadernos.
          </p>
        </div>

        <div className="mask-fade-x relative overflow-hidden border-t border-border/60 py-3.5">
          <div className="marquee flex w-max items-center gap-6 px-8">
            {ticker.map((label, i) => (
              <span
                key={`${label}-${i}`}
                className="flex shrink-0 items-center gap-6 font-mono text-[0.58rem] uppercase tracking-[0.32em] text-muted-foreground/70"
              >
                {label}
                <span
                  aria-hidden
                  className="size-1 shrink-0 rounded-full bg-accent-2/70"
                />
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Columna del formulario ─────────────────────────────────────────
          Alineada a la izquierda, no centrada: los layouts editoriales tienen
          un borde izquierdo (doctrine/00-philosophy.md). */}
      <section className="flex items-center px-8 py-14 sm:px-14 lg:px-16">
        <div className="w-full max-w-sm">
          <div className="flex items-center gap-2 pb-2">
            <span aria-hidden className="h-px w-4 bg-accent" />
            <span className="font-mono text-[0.6rem] uppercase tracking-[0.32em] text-muted-foreground">
              Acceso
            </span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl">Identifícate</h1>
          <p className="pt-3 font-editorial text-sm text-muted-foreground">
            {wanted ? (
              <>
                Para entrar en{" "}
                <strong className="font-semibold text-foreground">
                  {wanted.label}
                </strong>{" "}
                hace falta sesión. Después se vuelve ahí solo.
              </>
            ) : (
              "Sistema privado, una sola cuenta. La sesión dura 30 días."
            )}
          </p>

          <LoginForm from={target} />

          <p className="mt-12 font-mono text-[0.55rem] uppercase tracking-[0.28em] text-muted-foreground/60">
            RR Nexus · {moduleItems.length} módulos · acceso restringido
          </p>
        </div>
      </section>
    </div>
  );
}
