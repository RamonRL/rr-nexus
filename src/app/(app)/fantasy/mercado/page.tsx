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
      <FantasyEmpty title="Mercado vacío">
        Todavía no se ha capturado ningún mercado. Se renueva cada día y queda
        archivado, así que con el tiempo esta pantalla podrá comparar lo que se pide
        hoy con lo que se pedía la semana pasada.
      </FantasyEmpty>
    );
  }

  const bargains = rows.filter((r) => r.discount < 0);
  const cheapest = [...rows].sort((a, b) => a.discount - b.discount)[0];
  const total = rows.reduce((s, r) => s + r.salePrice, 0);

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
            value={bargains.length}
            label="Por debajo de su valor"
            sub={bargains.length ? "La columna Prima en negativo" : "Ninguno hoy"}
          />
          <StatNumber
            value={cheapest ? fantasyEuros(Math.abs(cheapest.discount)) : "—"}
            label="Mayor descuento"
            sub={cheapest?.nickname}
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
