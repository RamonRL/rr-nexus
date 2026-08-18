import type { Metadata } from "next";
import { FantasyEmpty } from "@/components/fantasy/bits";
import { MarketBoard } from "@/components/fantasy/MarketBoard";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { StatNumber } from "@/components/patterns/StatNumber";
import { getFantasyMarket } from "@/db/fantasy-queries";
import { fantasyEuros } from "@/lib/fantasy";
import { nowSeconds } from "@/lib/today";

export const metadata: Metadata = {
  title: "Fantasy · Mercado",
  description: "El mercado diario, cruzado con el precio real de cada jugador.",
};

export default async function FantasyMercadoPage() {
  const { date, rows } = await getFantasyMarket();

  if (rows.length === 0) {
    return (
      <FantasyEmpty title="Mercado cerrado">
        No hay ninguna subasta abierta ahora mismo. Las que cierran se retiran de
        aquí en cuanto vence su hora —enseñar una puja que ya no se puede hacer es
        peor que no enseñar nada—, y el mercado nuevo aparece en la siguiente
        captura.
      </FantasyEmpty>
    );
  }

  // La puja mínima es el valor de mercado, así que ya no hay chollos que
  // contar: nadie compra por debajo de lo que vale. Lo que sí decide es qué
  // sube, y a qué puedo llegar.
  const affordable = rows.filter((r) => r.mustSell <= 0);
  const hottest = [...rows].sort((a, b) => b.deltaDay - a.deltaDay)[0];
  const total = rows.reduce((s, r) => s + r.marketValue, 0);

  return (
    <div className="flex flex-col gap-10">
      <section className="spotlight relative isolate overflow-hidden rounded-lg border border-border px-6 py-8 sm:px-8">
        <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />
        <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
          <StatNumber
            value={rows.length}
            label="En venta hoy"
            sub={date ? `Mercado del ${formatDate(date)}` : undefined}
            tone="accent"
            glow
          />
          <StatNumber
            value={affordable.length}
            label="A tu alcance"
            sub={
              affordable.length
                ? "Tu puja máxima les llega"
                : "Ninguno sin vender antes"
            }
          />
          <StatNumber
            value={hottest ? fantasyEuros(hottest.deltaDay) : "—"}
            label="Más sube hoy"
            sub={hottest?.nickname}
            tone={hottest && hottest.deltaDay >= 0 ? "success" : "danger"}
          />
          <StatNumber value={fantasyEuros(total)} label="Valor del escaparate" />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <Eyebrow>Escaparate</Eyebrow>
        <MarketBoard rows={rows} nowSec={nowSeconds()} />
      </section>
    </div>
  );
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long" }).format(
    new Date(`${iso}T12:00:00`),
  );
}
