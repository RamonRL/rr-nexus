import type { Metadata } from "next";
import { ActivityFeed } from "@/components/fantasy/ActivityFeed";
import { ChangesDigest } from "@/components/fantasy/ChangesDigest";
import { FantasyEmpty } from "@/components/fantasy/bits";
import { ManagerLedger } from "@/components/fantasy/ManagerLedger";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { StatNumber } from "@/components/patterns/StatNumber";
import { getFantasyChanges, getFantasyFeed, getFantasyLedger } from "@/db/fantasy-queries";
import { fetchCurrentWeek } from "@/lib/bridges/fantasy";
import { fantasyEuros } from "@/lib/fantasy";
import { daysUntil } from "@/lib/today";

export const metadata: Metadata = {
  title: "Fantasy · Liga",
  description: "La contabilidad de la liga y el registro de movimientos.",
};

export default async function FantasyLigaPage() {
  const [ledger, feed, week, changes] = await Promise.all([
    getFantasyLedger(),
    getFantasyFeed(500),
    fetchCurrentWeek(),
    getFantasyChanges(),
  ]);

  const hasChanges =
    changes.risers.length + changes.fallers.length + changes.clauseRaises.length +
    changes.newListings.length + changes.moves.length > 0;

  const leader = ledger.managers[0] ?? null;
  const richest = [...ledger.managers].sort((a, b) => b.cash - a.cash)[0] ?? null;
  const days = week.ok ? daysUntil(week.week.openingWeekDate) : null;
  const preseason = days != null && days > 0;

  if (ledger.managers.length === 0) {
    return (
      <FantasyEmpty title="Sin datos todavía">
        Aún no se ha capturado nada de la liga. En cuanto el puente entre con tus
        credenciales y corra la primera captura, aquí aparecerá la contabilidad de
        cada participante.
      </FantasyEmpty>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      {/* La banda de cifras. Una sola brilla: la que contesta a la pregunta que
          de verdad se hace uno al entrar. */}
      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
        <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
        <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
          {preseason ? (
            <StatNumber
              value={days}
              label="Días para el estreno"
              sub={`Jornada ${week.ok ? week.week.weekNumber : "?"} · el mercado abre con ella`}
              tone="accent"
              glow
            />
          ) : (
            <StatNumber
              value={fantasyEuros(ledger.moneyMoved)}
              label="Dinero movido"
              sub={`${ledger.totalOperations} operaciones en la liga`}
              tone="accent"
              glow
            />
          )}
          <StatNumber
            value={leader ? fantasyEuros(leader.netWorth) : "—"}
            label="Mayor patrimonio"
            sub={leader?.managerName}
          />
          <StatNumber
            value={richest ? fantasyEuros(richest.cash) : "—"}
            label="Más caja"
            sub={richest?.managerName}
          />
          <StatNumber
            value={ledger.managers.length}
            label="Participantes"
            sub={
              ledger.moneyMoved > 0
                ? `${fantasyEuros(ledger.moneyMoved)} movidos`
                : "Sin movimientos todavía"
            }
          />
        </div>
      </section>

      {ledger.unknownTypes.length > 0 ? (
        <p className="rounded-lg border border-warning/40 bg-surface px-5 py-4 font-editorial text-sm text-muted-foreground">
          Han aparecido movimientos de un tipo que todavía no sé interpretar (
          <span className="tabular font-mono text-xs text-warning">
            {ledger.unknownTypes.join(", ")}
          </span>
          ). Ese dinero <strong className="text-foreground">no está contabilizado</strong> en
          las cifras de abajo. Los eventos están guardados en crudo, así que en cuanto
          se mapeen las cuentas se recalculan solas.
        </p>
      ) : null}

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Eyebrow>Contabilidad</Eyebrow>
          <p className="font-editorial text-xs text-muted-foreground">
            Ordena por cualquier columna
          </p>
        </div>
        <ManagerLedger managers={ledger.managers} myTeamId={ledger.myTeamId} />
        <p className="max-w-3xl font-editorial text-xs text-muted-foreground">
          La app oficial solo enseña tu propio saldo: el de los demás está
          reconstruido reproduciendo el registro de movimientos sobre el presupuesto
          de partida. Los movimientos son exactos; el saldo absoluto de los rivales
          depende de que su presupuesto inicial fuera el estándar de{" "}
          <span className="tabular">100 M</span>.
        </p>
      </section>

      {hasChanges ? (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Eyebrow>Qué cambió</Eyebrow>
            <p className="font-editorial text-xs text-muted-foreground">
              Frente a la captura anterior
            </p>
          </div>
          <ChangesDigest changes={changes} />
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Eyebrow>Movimientos · {feed.length}</Eyebrow>
          {feed.length > 25 ? (
            <p className="font-editorial text-xs text-muted-foreground">25 por página</p>
          ) : null}
        </div>
        {feed.length === 0 ? (
          <FantasyEmpty title="Liga en calma">
            Todavía no se ha movido nada. Cuando empiece el mercado, aquí quedará
            cada compra, cada venta y cada clausulazo con su precio y su hora.
          </FantasyEmpty>
        ) : (
          <ActivityFeed rows={feed} />
        )}
      </section>
    </div>
  );
}
