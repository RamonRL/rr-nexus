import type { Metadata } from "next";
import { Flame, PenLine } from "lucide-react";
import { EntryCard } from "@/components/diario/EntryCard";
import { EntryComposer } from "@/components/diario/EntryComposer";
import { kindMeta } from "@/components/diario/kinds";
import { moduleByHref, moduleItems } from "@/components/nav-config";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { modStyle } from "@/components/patterns/module";
import { getDayContext, getJournal, getJournalDay } from "@/db/journal-queries";
import { promptOfDay, resurfaced } from "@/lib/journal";
import { computeStreak, longestStreak } from "@/lib/metrics";
import { dayStartSeconds, longDate, today } from "@/lib/today";
import { cn } from "@/rr-design/components/cn";

const MODULE = moduleByHref("/diario");

export const metadata: Metadata = {
  title: "Diario · Hoy",
  description: MODULE.blurb,
};

/** Los módulos, sin el icono: una función no cruza al cliente. */
const MODULES = moduleItems.map(({ href, label, colorVar }) => ({ href, label, colorVar }));

export default async function DiarioPage() {
  // El reloj se lee aquí, una vez, y baja por props: dentro del render es impuro.
  const date = today();
  const dayStart = dayStartSeconds(date);

  const [entries, ofToday, context] = await Promise.all([
    getJournal(),
    getJournalDay(date),
    getDayContext(dayStart, dayStart + 86_399),
  ]);

  const dates = entries.map((e) => e.date);
  const streak = computeStreak(dates, date);
  const best = longestStreak(dates);
  const back = resurfaced(entries, date);

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <Eyebrow>{longDate()}</Eyebrow>
          {streak > 0 ? (
            <span className="inline-flex items-center gap-1.5 font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground">
              <Flame className="size-3.5 text-accent" />
              {streak} {streak === 1 ? "día" : "días"} seguidos
              {best > streak ? (
                <span className="text-muted-foreground/60">· récord {best}</span>
              ) : null}
            </span>
          ) : null}
        </div>

        {/* La pregunta del día. Un diario en blanco es una pregunta sin hacer, y
            un «no hay entradas» no invita a escribir nada. */}
        <p className="max-w-2xl font-editorial text-sm text-muted-foreground">
          {promptOfDay(date)}
        </p>

        <EntryComposer today={date} modules={MODULES} />
      </section>

      {context.length > 0 ? (
        <section className="flex flex-col gap-3">
          <Eyebrow>Hoy en el resto del nexus</Eyebrow>
          {/* Ninguna app de notas puede enseñar esto: el gimnasio, los hábitos y
              la liga escriben en la misma tabla que el diario. Es el contexto que
              uno no recuerda al escribir y el que da valor a la entrada dentro
              de un año. */}
          <ul className="flex flex-col gap-1.5">
            {context.map((row) => {
              const mod = MODULES.find((m) => m.href === row.module);
              return (
                <li
                  key={`${row.at}-${row.summary}`}
                  style={mod ? modStyle(mod.colorVar) : undefined}
                  className={cn(
                    "border-l-2 pl-3 font-editorial text-sm text-muted-foreground",
                    mod ? "border-mod" : "border-border",
                  )}
                >
                  {row.summary}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {ofToday.length > 0 ? (
        <section className="flex flex-col gap-5">
          <Eyebrow>
            Lo de hoy · {ofToday.length} {ofToday.length === 1 ? "entrada" : "entradas"}
          </Eyebrow>
          <div className="flex flex-col gap-7">
            {ofToday.map((entry) => (
              <EntryCard key={entry.id} entry={entry} today={date} modules={MODULES} />
            ))}
          </div>
        </section>
      ) : null}

      {back.length > 0 ? (
        <section className="flex flex-col gap-4">
          <Eyebrow tone="accent">Reencuentro</Eyebrow>
          <div className="grid gap-4 sm:grid-cols-2">
            {back.map(({ label, entry, daysOff }) => {
              const kind = kindMeta(entry.kind);
              return (
                <article
                  key={entry.id}
                  className="dot-grid rounded-lg border border-border bg-surface p-4"
                >
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <span className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-accent">
                      {label}
                    </span>
                    <span className="tabular font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground/70">
                      {entry.date}
                      {daysOff > 0 ? ` · ±${daysOff} d` : ""}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-xl leading-tight">{entry.title}</h3>
                  <p className={cn("mt-1.5 font-mono text-[0.5rem] uppercase tracking-[0.18em]", kind.className)}>
                    {kind.label}
                  </p>
                  {entry.body ? (
                    <p className="mt-2 line-clamp-4 font-editorial text-sm text-muted-foreground">
                      {entry.body}
                    </p>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {entries.length === 0 ? (
        <p className="flex items-center gap-2 font-editorial text-sm text-muted-foreground">
          <PenLine className="size-4 text-accent" />
          Esta es la primera. Dentro de un año esta pantalla te la va a devolver.
        </p>
      ) : null}
    </div>
  );
}
