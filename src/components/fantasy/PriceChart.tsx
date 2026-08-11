"use client";

import { useState } from "react";
import { fantasyEuros } from "@/lib/fantasy";

/**
 * La curva de precio de un jugador.
 *
 * Una sola serie, así que no lleva leyenda: el título de la sección la nombra.
 * Sin rejilla ni eje de la Y en números redondos — lo que importa aquí no es
 * leer el valor exacto de cada día, que está en el tooltip, sino la forma: si
 * lleva tres semanas subiendo o acaba de pegar el pico.
 *
 * Los ejes son recesivos a propósito y las referencias son las dos que de
 * verdad sitúan el precio de hoy: el máximo y el mínimo de la serie.
 */

const W = 720;
const H = 200;
const PAD_T = 14;
const PAD_B = 22;

export function PriceChart({
  series,
  label = "precio",
  unit = "días",
}: {
  series: { date: string; marketValue: number }[];
  /** Qué serie es, para la etiqueta accesible. La misma pieza sirve para el
   *  precio de un jugador y para el patrimonio de un mánager. */
  label?: string;
  /**
   * Qué cuenta el pie de la gráfica. El precio y el patrimonio tienen un punto
   * por día, pero la caja tiene uno por operación: decir "días" ahí sería
   * mentir sobre el eje.
   */
  unit?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);

  if (series.length < 2) {
    return (
      <p className="font-editorial text-sm text-muted-foreground">
        Todavía no hay serie suficiente para dibujar la evolución.
      </p>
    );
  }

  const values = series.map((s) => s.marketValue);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const x = (i: number) => (i / (series.length - 1)) * W;
  const y = (v: number) => PAD_T + (1 - (v - min) / span) * (H - PAD_T - PAD_B);

  const line = series
    .map((s, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(s.marketValue).toFixed(1)}`)
    .join(" ");

  // El relleno cierra contra la base para dar cuerpo a la curva sin añadir
  // una segunda serie ni un segundo color.
  const area = `${line} L${W},${H - PAD_B} L0,${H - PAD_B} Z`;

  const active = hover != null ? series[hover] : null;
  const first = series[0];
  const last = series[series.length - 1];
  const overall = last.marketValue - first.marketValue;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-none"
          role="img"
          aria-label={`Evolución del ${label} entre ${first.date} y ${last.date}`}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const ratio = (e.clientX - box.left) / box.width;
            const i = Math.round(ratio * (series.length - 1));
            setHover(Math.min(series.length - 1, Math.max(0, i)));
          }}
        >
          <defs>
            <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" className="[stop-color:var(--color-accent)]" stopOpacity="0.22" />
              <stop offset="100%" className="[stop-color:var(--color-accent)]" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Referencias: máximo y mínimo. Discontinuas y tenues, que son
              contexto y no datos. */}
          {[max, min].map((v) => (
            <line
              key={v}
              x1={0}
              x2={W}
              y1={y(v)}
              y2={y(v)}
              className="stroke-border"
              strokeWidth={1}
              strokeDasharray="3 4"
              vectorEffect="non-scaling-stroke"
            />
          ))}

          <path d={area} fill="url(#priceFill)" />
          <path
            d={line}
            fill="none"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            className="stroke-accent"
          />

          {active ? (
            <>
              <line
                x1={x(hover!)}
                x2={x(hover!)}
                y1={PAD_T}
                y2={H - PAD_B}
                className="stroke-accent"
                strokeWidth={1}
                strokeOpacity={0.5}
                vectorEffect="non-scaling-stroke"
              />
              <circle
                cx={x(hover!)}
                cy={y(active.marketValue)}
                r={4}
                className="fill-accent stroke-surface"
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              />
            </>
          ) : (
            <circle cx={x(series.length - 1)} cy={y(last.marketValue)} r={3.5} className="fill-accent" />
          )}
        </svg>

        {/* El valor va en tokens de texto, nunca en el color de la serie. */}
        <div className="pointer-events-none absolute right-0 top-0 text-right">
          <p className="tabular font-display text-xl leading-none">
            {fantasyEuros(active ? active.marketValue : last.marketValue)}
          </p>
          <p className="font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground">
            {active ? formatDay(active.date) : "hoy"}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground">
        <span>{formatDay(first.date)}</span>
        <span className="tabular">
          {overall >= 0 ? "+" : "−"}
          {fantasyEuros(Math.abs(overall))} en {series.length} {unit}
        </span>
        <span>{formatDay(last.date)}</span>
      </div>
    </div>
  );
}

function formatDay(iso: string): string {
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" }).format(
    new Date(`${iso}T12:00:00`),
  );
}
