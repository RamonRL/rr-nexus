import { Delta } from "@/components/fantasy/bits";
import type { LedgerRow } from "@/db/fantasy-queries";
import { fantasyEuros, maxBid } from "@/lib/fantasy";
import { cn } from "@/rr-design/components/cn";

/**
 * El estado de mi equipo, de un vistazo.
 *
 * Es lo primero que se ve al entrar, así que manda una sola cifra: el
 * patrimonio, grande y encendida. Detrás, la posición en la liga como numeral
 * fantasma gigantesco — la doctrina pide que un elemento tenga la confianza de
 * ser grande, y en una liga la posición es lo que se lleva pegado todo el día.
 *
 * El resto son cifras de apoyo en una fila mono, deliberadamente pequeñas: si
 * todas gritaran, ninguna se leería.
 */
export function MyTeamBanner({
  me,
  total,
}: {
  me: LedgerRow;
  /** Participantes en la liga, para el "de N" de la posición. */
  total: number;
}) {
  const inDebt = me.cash < 0;

  return (
    <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border">
      <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.05]" />

      {/* El numeral fantasma. Recortado por el contenedor y tras el contenido:
          da profundidad sin competir por la lectura. */}
      {me.position != null ? (
        <span
          aria-hidden
          className="pointer-events-none absolute -right-2 -top-8 select-none font-display text-[11rem] leading-none text-foreground/[0.04] sm:-top-12 sm:text-[15rem]"
        >
          {me.position}
        </span>
      ) : null}

      {/* El raíl del hue del módulo: es el único sitio donde aparece el carmín. */}
      <span aria-hidden className="absolute inset-y-4 left-0 w-0.5 rounded-full bg-accent" />

      <div className="relative flex flex-col gap-7 px-6 py-7 sm:px-8 sm:py-8">
        <div>
          <p className="font-mono text-[0.58rem] uppercase tracking-[0.28em] text-accent">
            Mi equipo
          </p>
          <h2 className="mt-1.5 font-display text-3xl leading-none sm:text-4xl">
            {me.managerName}
          </h2>
        </div>

        <div className="flex flex-wrap items-end gap-x-12 gap-y-6">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-[0.55rem] uppercase tracking-[0.28em] text-muted-foreground">
              Patrimonio
            </span>
            <span className="tabular glow-accent font-display text-5xl leading-none text-accent sm:text-6xl">
              {fantasyEuros(me.netWorth)}
            </span>
            <span className="mt-0.5 flex items-center gap-2 font-editorial text-xs text-muted-foreground">
              <span>Hoy</span>
              <Delta value={me.dailyRise} showZero />
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <span className="font-mono text-[0.55rem] uppercase tracking-[0.28em] text-muted-foreground">
              Posición
            </span>
            <span className="tabular font-display text-4xl leading-none sm:text-5xl">
              {me.position ?? "—"}
              <span className="ml-1 font-mono text-xs tracking-[0.1em] text-muted-foreground">
                de {total}
              </span>
            </span>
            <span className="mt-0.5 font-editorial text-xs text-muted-foreground">
              <span className="tabular">{me.points ?? 0}</span> puntos
            </span>
          </div>
        </div>

        {/* Cifras de apoyo. Una caja en negativo se dice en rojo: en este juego
            se puede quedar a deber, y taparlo sería el peor de los silencios. */}
        <dl className="grid grid-cols-2 gap-x-8 gap-y-4 border-t border-border/70 pt-5 sm:grid-cols-4">
          <Figure
            label="Caja"
            value={fantasyEuros(me.cash)}
            tone={inDebt ? "danger" : "default"}
            note={inDebt ? "en negativo" : undefined}
          />
          <Figure label="Plantilla" value={fantasyEuros(me.teamValue)} note={`${me.squadSize} jugadores`} />
          <Figure label="Puja máxima" value={fantasyEuros(maxBid(me))} note="caja + 20% plantilla" />
          <Figure label="Operaciones" value={String(me.operations)} note="compras y ventas" />
        </dl>
      </div>
    </section>
  );
}

function Figure({
  label,
  value,
  note,
  tone = "default",
}: {
  label: string;
  value: string;
  note?: string;
  tone?: "default" | "danger";
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="font-mono text-[0.5rem] uppercase tracking-[0.24em] text-muted-foreground">
        {label}
      </dt>
      <dd
        className={cn(
          "tabular font-display text-xl leading-none",
          tone === "danger" && "text-danger",
        )}
      >
        {value}
      </dd>
      {note ? (
        <span className="font-editorial text-[0.68rem] text-muted-foreground">{note}</span>
      ) : null}
    </div>
  );
}
