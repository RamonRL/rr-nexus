import type { Metadata } from "next";
import { Scale } from "lucide-react";
import { DecisionQueue } from "@/components/diario/DecisionQueue";
import { EntryCard } from "@/components/diario/EntryCard";
import { moduleItems } from "@/components/nav-config";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { StatNumber } from "@/components/patterns/StatNumber";
import { getClosedOn, getJournal } from "@/db/journal-queries";
import { decisionScore, decisionState } from "@/lib/journal";
import { EmptyState } from "@/rr-design/components/EmptyState";
import { dayStartSeconds, nowSeconds, today } from "@/lib/today";

export const metadata: Metadata = {
  title: "Diario · Decisiones",
  description: "Las decisiones anotadas, su revisión pendiente y cómo salieron.",
};

const MODULES = moduleItems.map(({ href, label, colorVar }) => ({ href, label, colorVar }));

export default async function DecisionesPage() {
  const date = today();
  const now = nowSeconds();
  // El final del día de hoy en hora local: la lógica pura no sabe de husos.
  const dayEnd = dayStartSeconds(date) + 86_399;

  const [entries, closedOn] = await Promise.all([getJournal(), getClosedOn()]);
  const decisions = entries.filter((e) => e.kind === "decision");

  if (decisions.length === 0) {
    return (
      <EmptyState
        icon={<Scale className="size-5" />}
        title="Ninguna decisión anotada"
        description="Anota una en Hoy, con el tipo «Decisión», y ponle fecha de revisión. Cuando llegue, aparecerá aquí para que escribas cómo salió — que es la mitad que casi nadie hace."
      />
    );
  }

  const score = decisionScore(decisions, closedOn, now, dayEnd);

  // Pendientes: las que hay que mirar, las vencidas primero y luego por plazo.
  const pending = decisions
    .filter((e) => {
      const state = decisionState(e, now, dayEnd);
      return state === "vencida" || state === "vence-hoy" || state === "abierta";
    })
    .sort((a, b) => (a.reviewAt ?? Infinity) - (b.reviewAt ?? Infinity));

  const closed = decisions.filter((e) => e.verdict != null);

  return (
    <div className="flex flex-col gap-10">
      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
        <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
        <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
          <StatNumber
            value={`${score.accuracyPct}%`}
            label="Acierto"
            sub={
              score.closed === 0
                ? "aún sin cerrar ninguna"
                : `${score.right} de ${score.closed} cerradas`
            }
            tone={score.accuracyPct >= 50 ? "accent" : "foreground"}
            glow={score.closed > 0}
          />
          <StatNumber
            value={score.overdue}
            label="Por revisar"
            sub={score.overdue > 0 ? "ya les pasó la fecha" : "ninguna vencida"}
            tone={score.overdue > 0 ? "danger" : "foreground"}
          />
          <StatNumber
            value={score.avgDaysToClose > 0 ? `${score.avgDaysToClose} d` : "—"}
            label="Tardas en revisar"
            sub="desde que la anotas"
          />
        </div>
      </section>

      {pending.length > 0 ? (
        <section className="flex flex-col gap-4">
          <Eyebrow>Pendientes · {pending.length}</Eyebrow>
          <DecisionQueue
            decisions={pending}
            nowSec={now}
            dayEndSec={dayEnd}
            modules={MODULES}
          />
        </section>
      ) : null}

      {closed.length > 0 ? (
        <section className="flex flex-col gap-5">
          <Eyebrow>Cerradas · {closed.length}</Eyebrow>
          <div className="flex flex-col gap-7">
            {closed.map((entry) => (
              <EntryCard key={entry.id} entry={entry} today={date} modules={MODULES} showDate />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
