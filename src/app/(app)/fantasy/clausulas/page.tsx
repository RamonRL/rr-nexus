import type { Metadata } from "next";
import { LockOpen, ShieldAlert, Star } from "lucide-react";
import { ClauseCountdown, Delta, FantasyEmpty, Money, PlayerCell } from "@/components/fantasy/bits";
import { ClauseWhatIf } from "@/components/fantasy/ClauseWhatIf";
import { FavoriteStar } from "@/components/fantasy/FavoriteStar";
import { ClauseRisk } from "@/components/fantasy/ClauseRisk";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { StatNumber } from "@/components/patterns/StatNumber";
import { type ClauseRow, getFantasyClauses, getFantasyRisk } from "@/db/fantasy-queries";
import { nowSeconds } from "@/lib/today";
import { fantasyEuros, unlockMoment } from "@/lib/fantasy";
import { cn } from "@/rr-design/components/cn";

export const metadata: Metadata = {
  title: "Fantasy · Cláusulas",
  description: "A quién se puede clausular, por cuánto y cuándo se abre la ventana.",
};

export default async function FantasyClausulasPage() {
  const [{ rows, budget, squadValue, date }, risk] = await Promise.all([
    getFantasyClauses(),
    getFantasyRisk(),
  ]);
  const now = nowSeconds();

  if (rows.length === 0) {
    return (
      <FantasyEmpty title="Sin plantillas rivales">
        Todavía no se han capturado las plantillas de la liga. En cuanto corra la
        primera captura, aquí estará cada jugador rival con el precio de su cláusula
        y la cuenta atrás para poder pagarla.
      </FantasyEmpty>
    );
  }

  // Ya vienen ordenados por apertura, así que el filtro conserva ese orden.
  const favorites = rows.filter((r) => r.favorite);
  const open = rows.filter((r) => r.unlocked);
  const locked = rows.filter((r) => !r.unlocked);
  const affordable = rows.filter((r) => r.affordable);
  // El próximo en abrirse es el primero de los bloqueados: ya vienen ordenados.
  const next = locked[0];

  return (
    <div className="flex flex-col gap-10">
      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
        <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
        <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
          <StatNumber
            value={open.length}
            label="Cláusulas abiertas"
            sub={open.length ? "Se pueden pagar ahora mismo" : "Todas blindadas todavía"}
            tone={open.length ? "accent" : "foreground"}
            glow={open.length > 0}
          />
          <StatNumber
            value={budget != null ? fantasyEuros(budget) : "—"}
            label="Tu caja"
            sub={budget != null ? `${affordable.length} a tu alcance` : "Sin datos de tu saldo"}
          />
          <StatNumber
            value={next ? <ClauseCountdown seconds={next.secondsToUnlock} /> : "—"}
            label="Próxima en abrirse"
            sub={next ? `${next.nickname} · ${next.ownerName}` : undefined}
          />
          <StatNumber
            value={rows.length}
            label="Jugadores rivales"
            sub={date ? `Foto del ${formatDate(date)}` : undefined}
          />
        </div>
      </section>

      {/* Los favoritos van antes que nada: si has marcado a alguien es porque
          quieres verlo al abrir la pantalla, no después de dos pantallazos. */}
      {favorites.length > 0 ? (
        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <Star className="size-4 text-accent" fill="currentColor" />
            <Eyebrow tone="accent">Tus favoritos · {favorites.length}</Eyebrow>
          </div>
          <ClauseTable rows={favorites} budget={budget} squadValue={squadValue} now={now} />
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <ShieldAlert className="size-4 text-warning" />
          <Eyebrow>Tu riesgo</Eyebrow>
        </div>
        <ClauseRisk risk={risk} now={now} />
      </section>

      {open.length > 0 ? (
        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <LockOpen className="size-4 text-success" />
            <Eyebrow>Se pueden pagar ya</Eyebrow>
          </div>
          <ClauseTable rows={open} budget={budget} squadValue={squadValue} now={now} highlightOpen />
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <Eyebrow>
          {open.length > 0 ? "Blindadas" : "Todas"} · por orden de apertura
        </Eyebrow>
        <ClauseTable rows={locked} budget={budget} squadValue={squadValue} now={now} />
        <p className="max-w-3xl font-editorial text-xs text-muted-foreground">
          El precio de la cláusula sube cuando su dueño la refuerza, y este módulo
          solo lo sabe el día que lo captura. Antes de pagar una, comprueba la cifra
          en la app: aquí está la de{" "}
          {date ? formatDate(date) : "la última captura"}.
        </p>
      </section>
    </div>
  );
}

/**
 * La tabla de objetivos.
 *
 * El gap —lo que la cláusula pide de más sobre lo que el jugador vale— es la
 * columna que decide si un clausulazo es un robo o un despilfarro, y las dos
 * subidas dicen si ese gap se está cerrando solo: un jugador que sube un millón
 * al día se come un sobreprecio de tres en tres días.
 */
function ClauseTable({
  rows,
  budget,
  squadValue,
  now,
  highlightOpen = false,
}: {
  rows: ClauseRow[];
  budget: number | null;
  /** Para el simulador: la plantilla presta capacidad de puja. */
  squadValue: number | null;
  /** Se recibe desde la página: leer el reloj dentro del render es impuro. */
  now: number;
  highlightOpen?: boolean;
}) {
  if (rows.length === 0) {
    return (
      <p className="font-editorial text-sm text-muted-foreground">
        Ninguna en este grupo.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[74rem] border-collapse">
          <thead>
            <tr className="border-b border-border bg-surface-2 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
              {/* La estrella abre la fila: es la única columna con la que se
                  interactúa, y buscarla al final de una tabla que se desplaza
                  en horizontal era pedirle al pulgar que la persiguiera. */}
              <th scope="col" className="w-10 py-2 pl-2 pr-0 text-center">
                <span className="sr-only">Favorito</span>
              </th>
              <th scope="col" className="px-3 py-2 text-left">Jugador</th>
              <th scope="col" className="px-3 py-2 text-left">Dueño</th>
              <th scope="col" className="px-3 py-2 text-right">Cláusula</th>
              <th scope="col" className="px-3 py-2 text-right">Vale</th>
              <th
                scope="col"
                className="px-3 py-2 text-right"
                title="Lo que la cláusula pide de más sobre el precio"
              >
                Gap
              </th>
              <th scope="col" className="px-3 py-2 text-right">Hoy</th>
              <th scope="col" className="px-3 py-2 text-right">7 días</th>
              <th scope="col" className="px-3 py-2 text-right">Falta</th>
              <th scope="col" className="px-3 py-2 text-right" title="Día y hora exactos, para la alarma">
                Se abre
              </th>
              <th scope="col" className="w-10 py-2 pl-0 pr-2 text-center">
                <span className="sr-only">Simular</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map((r) => {
              const out = budget != null && !r.affordable;
              return (
                <tr
                  key={r.playerId}
                  className={cn(
                    "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:bg-surface-2/60",
                    // Lo que no puedes pagar se apaga en vez de desaparecer:
                    // sigue siendo información, pero no compite por la atención.
                    out && "opacity-45",
                  )}
                >
                  {/* El raíl de "se puede pagar ya" viaja con la estrella: sigue
                      siendo el borde izquierdo de la fila. */}
                  <td className="relative w-10 py-2.5 pl-2 pr-0 text-center">
                    {highlightOpen ? (
                      <span
                        aria-hidden
                        className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-success"
                      />
                    ) : null}
                    <FavoriteStar playerId={r.playerId} nickname={r.nickname} favorite={r.favorite} />
                  </td>
                  <td className="max-w-[15rem] px-3 py-2.5">
                    <PlayerCell playerId={r.playerId} nickname={r.nickname} positionId={r.positionId} />
                  </td>
                  <td className="px-3 py-2.5 font-editorial text-xs text-muted-foreground">
                    {r.ownerName}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Money value={r.buyoutClause} size="md" />
                  </td>
                  <td className="tabular px-3 py-2.5 text-right font-mono text-xs text-muted-foreground">
                    {r.marketValue ? fantasyEuros(r.marketValue) : "—"}
                  </td>
                  {/* Aquí el gap se lee al revés que en "Tu riesgo": lo que
                      allí es colchón, aquí es sobreprecio. */}
                  <td className="tabular px-3 py-2.5 text-right font-mono text-xs">
                    {r.marketValue ? (
                      <span className={r.gap > 0 ? "text-warning" : "text-success"}>
                        {r.gap > 0 ? "+" : "−"}
                        {fantasyEuros(Math.abs(r.gap))}
                      </span>
                    ) : (
                      <span className="text-muted-foreground/50">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Delta value={r.deltaDay} />
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Delta value={r.deltaWeek} />
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <ClauseCountdown seconds={r.secondsToUnlock} />
                  </td>
                  {/* El momento exacto en hora de Madrid: es lo que se copia a
                      la alarma del móvil sin tener que sumar nada. */}
                  <td className="tabular px-3 py-2.5 text-right font-mono text-[0.62rem] text-muted-foreground">
                    {unlockMoment(r.lockedUntil, now)}
                  </td>
                  <td className="w-10 py-2.5 pl-0 pr-2 text-center">
                    <ClauseWhatIf
                      nickname={r.nickname}
                      ownerName={r.ownerName}
                      clause={r.buyoutClause}
                      playerValue={r.marketValue}
                      cash={budget}
                      squadValue={squadValue}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long" }).format(
    new Date(`${iso}T12:00:00`),
  );
}
