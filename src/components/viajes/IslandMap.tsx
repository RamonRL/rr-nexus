"use client";

import { useMemo } from "react";
import { kindMeta } from "@/components/viajes/kinds";
import {
  COAST,
  FRAME,
  ISLETS,
  LAGOONS,
  ROAD,
  TOWNS,
  VIEW,
} from "@/components/viajes/formentera-geo";
import { edgeMarker, project } from "@/lib/geo";
import type { TripItem } from "@/lib/trips";
import { cn } from "@/rr-design/components/cn";

/**
 * Formentera, con el plan encima.
 *
 * La isla es un `path` horneado de OpenStreetMap: ni tiles, ni librería, ni una
 * sola petición de red. Los puntos duermen en gris y solo se enciende el que
 * está señalado — **uno**, porque veintitantos puntos de colores serían el
 * arcoíris que delata la plantilla, y el acento es un evento.
 *
 * Lo que cae fuera de la isla —el vuelo desde Barcelona, el ferry desde Ibiza—
 * se recorta contra el borde en su dirección real y se dibuja como una punta de
 * flecha. Es preferible a no encender nada, que se lee como que está roto.
 */

/** Tamaño del texto dentro del lienzo de 1000 unidades. */
const LABEL = 26;
const TOWN = 21;

export type MapPoint = {
  item: TripItem;
  x: number;
  y: number;
  /** Presente solo si el sitio cae fuera del encuadre. */
  angle: number | null;
};

/** Los items que se pueden dibujar, ya proyectados. */
export function mapPoints(items: TripItem[]): MapPoint[] {
  return items.flatMap((item) => {
    if (item.lat == null || item.lon == null) return [];
    const point = project({ lat: item.lat, lon: item.lon }, FRAME);
    const edge = edgeMarker(point, VIEW);
    return [edge ? { item, x: edge.x, y: edge.y, angle: edge.angle } : { item, ...point, angle: null }];
  });
}

export function IslandMap({
  points,
  activeId,
  onHover,
  onPick,
}: {
  points: MapPoint[];
  activeId: number | null;
  onHover: (id: number | null) => void;
  onPick: (id: number) => void;
}) {
  const active = useMemo(() => points.find((p) => p.item.id === activeId) ?? null, [points, activeId]);
  const meta = active ? kindMeta(active.item.kind) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="relative isolate mx-auto w-full max-w-[32rem] overflow-hidden rounded-lg border border-border bg-surface lg:max-w-none">
        <div className="halftone pointer-events-none absolute inset-0 -z-10 opacity-[0.04]" />

        <svg
          viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
          className="h-auto w-full"
          role="img"
          aria-label="Mapa de Formentera con los sitios del viaje"
          onMouseLeave={() => onHover(null)}
        >
          <path d={COAST} className="fill-surface-2 stroke-border" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          <path d={ISLETS} className="fill-surface-2 stroke-border" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          <path d={LAGOONS} className="fill-bg stroke-border" strokeWidth={1} vectorEffect="non-scaling-stroke" />

          {/* La PM-820: cada tramo es un subpath, así no hay que coserlos. */}
          <path
            d={ROAD}
            fill="none"
            className="stroke-border"
            strokeWidth={1}
            strokeDasharray="6 5"
            vectorEffect="non-scaling-stroke"
          />

          {TOWNS.map((town) => (
            <text
              key={town.name}
              x={town.x + 10}
              y={town.y + TOWN / 3}
              fontSize={TOWN}
              className="fill-muted-foreground/70 font-mono uppercase"
              letterSpacing={2}
            >
              {town.name.replace("Sant ", "S. ").replace("El Pilar de la Mola", "El Pilar")}
            </text>
          ))}

          {points.map((point) => (
            <Pin
              key={point.item.id}
              point={point}
              active={point.item.id === activeId}
              onHover={onHover}
              onPick={onPick}
            />
          ))}

          {/* La etiqueta va la última: por encima de todos los puntos. */}
          {active ? <Label point={active} /> : null}
        </svg>
      </div>

      <aside className="flex flex-col justify-center gap-2">
        {active && meta ? (
          <>
            <div className="flex items-center gap-2">
              <meta.icon className={cn("size-4 shrink-0", meta.className)} />
              <span className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
                {meta.label}
                {active.item.area ? ` · ${active.item.area}` : ""}
              </span>
            </div>

            <h3 className="font-display text-2xl leading-tight">{active.item.title}</h3>

            {active.item.startsAt ? (
              <p className="tabular font-mono text-[0.6rem] uppercase tracking-[0.18em] text-accent">
                {active.item.date} · {active.item.startsAt}
              </p>
            ) : null}

            {active.item.notes ? (
              <p className="font-editorial text-xs leading-relaxed text-muted-foreground">
                {active.item.notes}
              </p>
            ) : null}

            {active.angle != null ? (
              <p className="font-editorial text-xs text-muted-foreground/70">
                Cae fuera de la isla: la flecha apunta hacia dónde.
              </p>
            ) : null}
          </>
        ) : (
          <>
            <p className="font-editorial text-sm text-muted-foreground">
              Pasa por encima de cualquier cosa de la lista y se enciende en el mapa. O clica un
              punto para saber qué es.
            </p>
            <p className="tabular mt-2 font-mono text-[0.55rem] uppercase tracking-[0.18em] text-muted-foreground/70">
              {points.length} sitios situados
            </p>
          </>
        )}
      </aside>
    </div>
  );
}

/** Un punto del plan. La diana invisible es lo que lo hace señalable. */
function Pin({
  point,
  active,
  onHover,
  onPick,
}: {
  point: MapPoint;
  active: boolean;
  onHover: (id: number | null) => void;
  onPick: (id: number) => void;
}) {
  const { item, x, y, angle } = point;

  return (
    <g
      tabIndex={0}
      role="button"
      aria-label={item.title}
      className="cursor-pointer outline-none"
      onMouseEnter={() => onHover(item.id)}
      // El foco por teclado enciende igual que el cursor: encender el punto
      // *es* el indicador de foco, y en un `<g>` un ring de CSS no pinta.
      onFocus={() => onHover(item.id)}
      onBlur={() => onHover(null)}
      onClick={() => onPick(item.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPick(item.id);
        }
      }}
    >
      {angle == null ? (
        <circle
          cx={x}
          cy={y}
          r={5}
          // El punto crece con un transform, no cambiando el radio: la doctrina
          // solo deja animar transform, opacidad y filtro.
          style={{ transformOrigin: `${x}px ${y}px` }}
          className={cn(
            "transition-[scale,fill,filter] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
            "motion-reduce:transition-none",
            active
              ? "scale-[1.8] fill-accent [filter:drop-shadow(0_0_14px_var(--color-accent))]"
              : "fill-muted-foreground/50",
          )}
        />
      ) : (
        <path
          d="M12,0 L-8,-9 L-8,9 Z"
          transform={`translate(${x} ${y}) rotate(${angle})`}
          className={cn(
            "transition-[fill,filter] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none",
            active ? "fill-accent [filter:drop-shadow(0_0_14px_var(--color-accent))]" : "fill-muted-foreground/50",
          )}
        />
      )}

      {/* Diana invisible: apuntar a un círculo de 5 unidades es imposible. */}
      <circle cx={x} cy={y} r={22} fill="transparent" />
    </g>
  );
}

/**
 * El nombre del punto encendido, dentro del mapa.
 *
 * El ancho del recuadro se estima a ojo desde el número de letras porque medir
 * texto en un SVG exige el DOM, y esto se pinta también en el servidor.
 */
function Label({ point }: { point: MapPoint }) {
  const text = point.item.title;
  const width = text.length * LABEL * 0.56 + 22;
  const flip = point.x + width + 30 > VIEW.w;
  const x = flip ? point.x - width - 18 : point.x + 18;
  const y = Math.min(Math.max(point.y, LABEL), VIEW.h - LABEL);

  return (
    <g className="pointer-events-none">
      <rect
        x={x}
        y={y - LABEL}
        width={width}
        height={LABEL * 1.6}
        rx={6}
        className="fill-bg stroke-accent/50"
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
      />
      <text
        x={x + 11}
        y={y + LABEL * 0.28}
        fontSize={LABEL}
        className="fill-foreground font-mono"
      >
        {text}
      </text>
    </g>
  );
}
