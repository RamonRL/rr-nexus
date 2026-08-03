import type { Metadata } from "next";
import { FantasyEmpty } from "@/components/fantasy/bits";
import { PlayerCatalog } from "@/components/fantasy/PlayerCatalog";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { StatNumber } from "@/components/patterns/StatNumber";
import { getFantasyCatalog } from "@/db/fantasy-queries";
import { fantasyEuros } from "@/lib/fantasy";

export const metadata: Metadata = {
  title: "Fantasy · Jugadores",
  description: "El catálogo de LaLiga con precios, variaciones y dueño en la liga.",
};

export default async function FantasyJugadoresPage() {
  const rows = await getFantasyCatalog();

  if (rows.length === 0) {
    return (
      <FantasyEmpty title="Catálogo vacío">
        Todavía no se ha capturado el catálogo. Es lo primero que hace la captura
        diaria, así que en cuanto corra una vez estarán aquí los casi setecientos
        jugadores de LaLiga con su precio.
      </FantasyEmpty>
    );
  }

  const free = rows.filter((r) => r.ownerName == null);
  const risers = [...rows].sort((a, b) => b.deltaDay - a.deltaDay);
  const topRiser = risers[0];
  const topFaller = risers[risers.length - 1];

  return (
    <div className="flex flex-col gap-10">
      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
        <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
        <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
          <StatNumber
            value={rows.length}
            label="Jugadores"
            sub={`${free.length} sin dueño en tu liga`}
            tone="accent"
            glow
          />
          <StatNumber
            value={topRiser ? fantasyEuros(topRiser.deltaDay) : "—"}
            label="Más sube hoy"
            sub={topRiser?.nickname}
            tone="success"
          />
          <StatNumber
            value={topFaller ? fantasyEuros(topFaller.deltaDay) : "—"}
            label="Más baja hoy"
            sub={topFaller?.nickname}
            tone="danger"
          />
          <StatNumber
            value={fantasyEuros(rows.reduce((s, r) => s + r.marketValue, 0))}
            label="Valor de LaLiga"
          />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <Eyebrow>Catálogo</Eyebrow>
        <PlayerCatalog rows={rows} />
      </section>
    </div>
  );
}
