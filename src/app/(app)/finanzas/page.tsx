import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { moduleByHref } from "@/components/nav-config";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { StatNumber } from "@/components/patterns/StatNumber";
import { BridgeUnavailable } from "@/components/patterns/BridgeUnavailable";
import { externalLinks } from "@/lib/bridges/links";
import { euros, fetchFinanceSnapshot } from "@/lib/bridges/rr-finance";
import { cn } from "@/rr-design/components/cn";

const MODULE = moduleByHref("/finanzas");

export const metadata: Metadata = {
  title: "Finanzas",
  description: MODULE.blurb,
};

export default async function FinanzasPage() {
  const [finance, links] = await Promise.all([
    fetchFinanceSnapshot(),
    Promise.resolve(externalLinks()),
  ]);
  const href = links["rr-finance"];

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
              Abrir rr-finance
              <ArrowUpRight className="size-3.5" />
            </a>
          ) : null
        }
      />

      {!finance.ok ? (
        <BridgeUnavailable
          item={MODULE}
          failure={finance}
          envKeys={[
            "RR_FINANCE_API_URL",
            "RR_FINANCE_USER",
            "RR_FINANCE_PASSWORD",
            "RR_FINANCE_URL",
          ]}
          note="Las credenciales son las de APP_USERNAME y APP_PASSWORD de la API desplegada en Render, que no son necesariamente las del .env local de rr-finance."
        />
      ) : (
        <>
          <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
            <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
            {/* Cifras completas, no compactas: aquí hay sitio y es el patrimonio
                de verdad — "38,6 mil €" es peor que "38.572 €" cuando cabe. */}
            <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
              <StatNumber
                value={euros(finance.snapshot.netWorth)}
                label="Patrimonio"
                sub="Líquido más cartera"
                tone="accent"
                glow
              />
              <StatNumber
                value={euros(finance.snapshot.liquid)}
                label="Líquido"
                sub={`${finance.snapshot.accounts.length} cuentas`}
              />
              <StatNumber
                value={euros(finance.snapshot.invested)}
                label="Cartera"
                sub={
                  finance.snapshot.returnPct == null
                    ? "Sin aportaciones registradas"
                    : `${finance.snapshot.returnPct >= 0 ? "+" : ""}${finance.snapshot.returnPct.toFixed(1)} % sobre ${euros(finance.snapshot.contributed)} aportados`
                }
                tone={
                  finance.snapshot.returnPct == null
                    ? "foreground"
                    : finance.snapshot.returnPct >= 0
                      ? "success"
                      : "danger"
                }
              />
            </div>
          </section>

          <div className="grid gap-10 lg:grid-cols-2">
            <section className="flex flex-col gap-4">
              <Eyebrow>Cuentas</Eyebrow>
              <div className="overflow-hidden rounded-lg border border-border bg-surface">
                <div className="divide-y divide-border/60">
                  {finance.snapshot.accounts.map((account) => (
                    <div
                      key={account.name}
                      className="flex items-center justify-between gap-4 px-4 py-3"
                    >
                      <span className="min-w-0 truncate font-mono text-[0.7rem] uppercase tracking-[0.14em] text-foreground">
                        {account.name}
                      </span>
                      <span
                        className={cn(
                          "tabular shrink-0 font-display text-lg leading-none",
                          account.balance < 0 ? "text-danger" : "text-foreground",
                        )}
                      >
                        {euros(account.balance)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="flex flex-col gap-4">
              <Eyebrow>Este mes</Eyebrow>
              <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
                <div className="flex flex-wrap gap-x-12 gap-y-6">
                  <StatNumber
                    value={euros(finance.snapshot.monthIncome)}
                    label="Ingresos"
                    tone="success"
                  />
                  <StatNumber
                    value={euros(finance.snapshot.monthExpenses)}
                    label="Gastos"
                    tone="danger"
                  />
                </div>
                <hr className="neon-rule-short" />
                <StatNumber
                  value={euros(finance.snapshot.monthBalance)}
                  label="Balance"
                  sub={
                    finance.snapshot.monthIncome === 0 &&
                    finance.snapshot.monthExpenses === 0
                      ? "Sin movimientos registrados este mes"
                      : finance.snapshot.monthBalance >= 0
                        ? "Se ha ahorrado"
                        : "Se ha gastado más de lo que ha entrado"
                  }
                  tone={finance.snapshot.monthBalance >= 0 ? "success" : "danger"}
                />
              </div>
            </section>
          </div>

          {finance.snapshot.assets.length > 0 ? (
            <section className="flex flex-col gap-4">
              <Eyebrow>Posiciones · {finance.snapshot.assets.length}</Eyebrow>
              <div className="scroll-x-only-on-pc overflow-x-auto rounded-lg border border-border bg-surface">
                <table className="w-full min-w-[38rem]">
                  <thead>
                    <tr className="border-b border-border bg-surface-2 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                      <th className="px-4 py-2 text-left font-normal">Activo</th>
                      <th className="w-24 px-2 py-2 text-right font-normal">Precio</th>
                      <th className="w-28 px-2 py-2 text-right font-normal">Aportado</th>
                      <th className="w-28 px-2 py-2 text-right font-normal">Valor</th>
                      <th className="w-28 px-4 py-2 text-right font-normal">Plusvalía</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {finance.snapshot.assets.map((asset) => (
                      <tr key={asset.name}>
                        <td className="px-4 py-2.5">
                          <span className="block max-w-[18rem] truncate text-sm text-foreground">
                            {asset.name}
                          </span>
                          {asset.type ? (
                            <span className="font-mono text-[0.52rem] uppercase tracking-[0.2em] text-muted-foreground/70">
                              {asset.type}
                            </span>
                          ) : null}
                        </td>
                        <td className="tabular px-2 py-2.5 text-right font-mono text-xs text-muted-foreground">
                          {asset.latestPrice == null
                            ? "—"
                            : euros(asset.latestPrice)}
                        </td>
                        <td className="tabular px-2 py-2.5 text-right font-mono text-xs text-muted-foreground">
                          {euros(asset.contributed)}
                        </td>
                        <td className="tabular px-2 py-2.5 text-right font-display text-lg leading-none">
                          {euros(asset.marketValue)}
                        </td>
                        <td
                          className={cn(
                            "tabular px-4 py-2.5 text-right font-mono text-xs",
                            asset.pnl > 0 && "text-success",
                            asset.pnl < 0 && "text-danger",
                            asset.pnl === 0 && "text-muted-foreground",
                          )}
                        >
                          {asset.pnl >= 0 ? "+" : ""}
                          {euros(asset.pnl)}
                          {asset.pnlPct != null ? (
                            <span className="block text-[0.6rem] text-muted-foreground/70">
                              {asset.pnlPct >= 0 ? "+" : ""}
                              {asset.pnlPct.toFixed(1)} %
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          <section className="halftone relative overflow-hidden rounded-lg border border-dashed border-border p-6">
            <div className="relative">
              <Eyebrow tone="accent">De dónde salen estos números</Eyebrow>
              <p className="mt-3 max-w-2xl font-editorial text-sm text-muted-foreground">
                Del puente de solo lectura con la API de{" "}
                <strong className="font-semibold text-foreground">rr-finance</strong>,
                consultada desde el servidor y con caché de cinco minutos. Aquí no
                se edita nada: para dar de alta un movimiento o una inversión, se
                abre rr-finance.
              </p>
              <p className="mt-3 max-w-2xl font-editorial text-sm text-muted-foreground">
                La cartera se valora a partir de las aportaciones mensuales y del
                último precio conocido de cada activo — la misma fuente y el mismo
                cálculo que usa el panel de rr-finance, no su endpoint{" "}
                <code className="font-mono text-xs">/investments/summary</code>,
                que tiene la tabla incompleta y los precios congelados.
              </p>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
