import type { Metadata } from "next";
import Link from "next/link";
import { Download, LogOut } from "lucide-react";
import { logoutAction } from "@/app/session-actions";
import { moduleByHref, settingsItem } from "@/components/nav-config";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { modStyle } from "@/components/patterns/module";
import { StatusPill } from "@/components/patterns/StatusPill";
import { getCurrentUser } from "@/lib/auth-server";
import { externalLinks } from "@/lib/bridges/links";
import { failureLabel } from "@/lib/bridges/result";
import { fetchAcademyProgress } from "@/lib/bridges/rr-academy";
import { fetchFinanceSnapshot } from "@/lib/bridges/rr-finance";

export const metadata: Metadata = {
  title: "Ajustes",
  description: settingsItem.blurb,
};

export default async function AjustesPage() {
  const [user, academy, finance] = await Promise.all([
    getCurrentUser(),
    fetchAcademyProgress(),
    fetchFinanceSnapshot(),
  ]);
  const links = externalLinks();

  const bridges = [
    {
      module: moduleByHref("/finanzas"),
      result: finance,
      url: links["rr-finance"],
      envKeys: [
        "RR_FINANCE_API_URL",
        "RR_FINANCE_URL",
        "RR_FINANCE_USER",
        "RR_FINANCE_PASSWORD",
      ],
    },
    {
      module: moduleByHref("/formacion"),
      result: academy,
      url: links["rr-academy"],
      envKeys: ["RR_ACADEMY_URL", "RR_ACADEMY_PROGRESS_TOKEN"],
    },
  ];

  const coworker = moduleByHref("/trabajo");

  return (
    <div className="flex flex-col gap-12">
      <ModuleHeader item={settingsItem} />

      {/* ── Sesión ─────────────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-4">
        <Eyebrow>Sesión</Eyebrow>
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-lg border border-border bg-surface p-5">
          <div className="flex items-center gap-4">
            <span className="grid size-11 place-items-center rounded-md bg-accent font-mono text-sm font-bold text-accent-foreground">
              {(user?.username ?? "??").slice(0, 2).toUpperCase()}
            </span>
            <div>
              <p className="font-display text-xl leading-none">
                {user?.username ?? "sin sesión"}
              </p>
              <p className="mt-1.5 font-mono text-[0.55rem] uppercase tracking-[0.24em] text-muted-foreground">
                Usuario único · cookie httpOnly · 30 días
              </p>
            </div>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-md border border-border px-3.5 py-2 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-muted-foreground outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-danger/50 hover:text-danger focus-visible:ring-2 focus-visible:ring-accent"
            >
              <LogOut className="size-3.5" />
              Cerrar sesión
            </button>
          </form>
        </div>
      </section>

      {/* ── Puentes ────────────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-4">
        <Eyebrow>Puentes de datos</Eyebrow>
        <p className="max-w-2xl font-editorial text-sm text-muted-foreground">
          Los puentes son de <strong className="font-semibold text-foreground">solo lectura</strong>{" "}
          y se consultan desde el servidor, con caché de cinco minutos. Si uno
          falla, su módulo lo dice y no muestra cifras — nunca un cero que parezca
          real.
        </p>

        <div className="flex flex-col gap-3">
          {bridges.map(({ module, result, url, envKeys }) => {
            const Icon = module.icon;
            return (
              <article
                key={module.href}
                style={modStyle(module.colorVar)}
                className="relative overflow-hidden rounded-lg border border-border bg-surface"
              >
                <span aria-hidden className="bg-mod absolute inset-y-0 left-0 w-0.5" />
                <div className="grid gap-4 py-4 pl-5 pr-4 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <Icon className="text-mod size-4 shrink-0" />
                      <span className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-foreground">
                        {module.label}
                      </span>
                      <span className="font-mono text-[0.58rem] tracking-[0.1em] text-muted-foreground/60">
                        {module.external}
                      </span>
                    </div>
                    <p className="mt-2 font-editorial text-xs text-muted-foreground">
                      {result.ok
                        ? "Conectado y devolviendo datos."
                        : failureLabel(result)}
                    </p>
                    <ul className="mt-3 flex flex-wrap gap-1.5">
                      {envKeys.map((key) => (
                        <li
                          key={key}
                          className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[0.55rem] tracking-[0.04em] text-muted-foreground/80"
                        >
                          {key}
                        </li>
                      ))}
                    </ul>
                    {url ? (
                      <p className="mt-2.5 font-mono text-[0.55rem] tracking-[0.04em] text-muted-foreground/60">
                        {url}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:items-end sm:gap-3">
                    {result.ok ? (
                      <StatusPill label="Conectado" tone="success" live />
                    ) : result.reason === "not_configured" ? (
                      <StatusPill label="Sin configurar" tone="muted" />
                    ) : (
                      <StatusPill label="Con error" tone="danger" />
                    )}
                    <Link
                      href={module.href}
                      className="font-mono text-[0.58rem] uppercase tracking-[0.2em] text-muted-foreground outline-none hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      Ver módulo
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}

          {/* rr-coworker no es un puente roto: es un puente que no existe. */}
          <article
            style={modStyle(coworker.colorVar)}
            className="relative overflow-hidden rounded-lg border border-dashed border-border bg-surface"
          >
            <span aria-hidden className="bg-mod absolute inset-y-0 left-0 w-0.5 opacity-40" />
            <div className="grid gap-4 py-4 pl-5 pr-4 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <coworker.icon className="text-mod size-4 shrink-0 opacity-70" />
                  <span className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-foreground">
                    {coworker.label}
                  </span>
                  <span className="font-mono text-[0.58rem] tracking-[0.1em] text-muted-foreground/60">
                    rr-coworker
                  </span>
                </div>
                <p className="mt-2 font-editorial text-xs text-muted-foreground">
                  Sin desplegar. No hay puente posible hasta que salga de local.
                </p>
                {links["rr-coworker"] ? (
                  <p className="mt-2.5 font-mono text-[0.55rem] tracking-[0.04em] text-muted-foreground/60">
                    {links["rr-coworker"]}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:items-end sm:gap-3">
                <StatusPill label="Solo local" tone="highlight" />
                <Link
                  href={coworker.href}
                  className="font-mono text-[0.58rem] uppercase tracking-[0.2em] text-muted-foreground outline-none hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Ver módulo
                </Link>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* ── Aplicación ─────────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-4">
        <Eyebrow>Aplicación</Eyebrow>
        <div className="dot-grid relative overflow-hidden rounded-lg border border-border bg-surface">
          <div className="relative flex flex-wrap items-center justify-between gap-6 p-5">
            <div className="min-w-0">
              <p className="font-display text-xl leading-none">Instalar en el móvil</p>
              <p className="mt-2 max-w-md font-editorial text-sm text-muted-foreground">
                A pantalla completa, sin barra de navegador y entre las demás apps.
                Sin pasar por ninguna tienda.
              </p>
            </div>
            <Link
              href="/instalar"
              className="inline-flex shrink-0 items-center gap-2 rounded-md border border-border px-3.5 py-2 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-foreground outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-accent/60 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Download className="size-3.5" />
              Cómo se instala
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
