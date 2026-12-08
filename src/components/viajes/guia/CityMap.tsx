"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MlMap, Marker } from "maplibre-gl";
import { ChevronLeft, ChevronRight, Expand, ListFilter, Minimize2, RotateCcw, X } from "lucide-react";
import { type Dispatch, type SetStateAction, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CAT_ORDER, CATS, catColor, DAY_LABEL } from "@/components/viajes/guia/cats";
import { useIsDark } from "@/components/ThemeToggle";
import { useGuide } from "@/components/viajes/guia/context";
import { PlaceCard } from "@/components/viajes/guia/PlaceCard";
import {
  dayRoute,
  type DayKey,
  EMPTY_FILTER,
  type GuideDay,
  type MapFilter,
  type Place,
  type PlaceCat,
  type Tier,
  toggleIn,
  visiblePlaces,
} from "@/lib/trip-guide";
import { cn } from "@/rr-design/components/cn";

/**
 * El mapa de la guía.
 *
 * MapLibre con las teselas vectoriales de OpenFreeMap: sin clave ni cuenta, y
 * con calles de verdad, que es lo que hace falta para orientarse andando. El
 * estilo oscuro de serie es gris puro, así que al cargar se repinta con los
 * tokens del skin: el agua y el fondo salen de las variables CSS, no de un hex.
 *
 * Los marcadores son DOM y su contenido lo pinta React por portal: así llevan el
 * icono de lucide, el color de su tipo vía `--cat-*` y el estado de hecho sin
 * duplicar nada en el lenguaje de estilos de MapLibre.
 */

/** Un estilo por tema: Positron es el claro de OpenFreeMap, sobrio como el oscuro. */
const STYLES = {
  dark: "https://tiles.openfreemap.org/styles/dark",
  light: "https://tiles.openfreemap.org/styles/positron",
} as const;
const styleFor = (dark: boolean) => (dark ? STYLES.dark : STYLES.light);
const OLD_TOWN: [number, number] = [8.5417, 47.3722];
const EASE = (t: number) => 1 - Math.pow(1 - t, 3);

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Un color CSS (con variables, oklch, color-mix…) a `rgba()`, que es lo que
 * entiende MapLibre. Se resuelve contra el DOM y se lee de un canvas de 1×1.
 */
function cssToRgba(expr: string): string | null {
  const probe = document.createElement("div");
  probe.style.color = expr;
  document.querySelector(".trip-guide")?.appendChild(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx || !resolved) return null;
  ctx.fillStyle = resolved;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
}

/** Lleva el estilo oscuro de OpenFreeMap a la placa navy del skin. */
function retint(map: MlMap) {
  const bg = cssToRgba("var(--color-bg)");
  const water = cssToRgba("color-mix(in oklch, var(--color-accent) 22%, var(--color-bg))");
  const park = cssToRgba("color-mix(in oklch, var(--color-success) 10%, var(--color-bg))");
  const label = cssToRgba("var(--color-muted-foreground)");
  const halo = cssToRgba("var(--color-bg)");

  for (const layer of map.getStyle().layers) {
    try {
      if (layer.type === "background" && bg) map.setPaintProperty(layer.id, "background-color", bg);
      else if (layer.type === "fill" && /water/.test(layer.id) && water) map.setPaintProperty(layer.id, "fill-color", water);
      else if (layer.type === "fill" && /park|wood|grass|landcover/.test(layer.id) && park) map.setPaintProperty(layer.id, "fill-color", park);
      else if (layer.type === "symbol" && label && halo) {
        map.setPaintProperty(layer.id, "text-color", label);
        map.setPaintProperty(layer.id, "text-halo-color", halo);
      }
    } catch {
      // Una capa sin esa propiedad no es un error: se queda como venía.
    }
  }
}

/** Encuadra lo visible: los sitios que se visitan, no el aeropuerto ni el hotel. */
function frame(map: MlMap, places: Place[], animate: boolean) {
  const core = places.filter((p) => p.cat !== "base" && p.cat !== "transporte");
  const essential = core.filter((p) => p.tier === "esencial");
  const use = essential.length >= 2 ? essential : core.length > 0 ? core : places;
  if (use.length === 0) return;

  const duration = animate && !reducedMotion() ? 900 : 0;
  if (use.length === 1) {
    map.easeTo({ center: [use[0].lon, use[0].lat], zoom: 15, duration, easing: EASE });
    return;
  }
  const lons = use.map((p) => p.lon);
  const lats = use.map((p) => p.lat);
  map.fitBounds(
    [
      [Math.min(...lons), Math.min(...lats)],
      [Math.max(...lons), Math.max(...lats)],
    ],
    { padding: { top: 110, bottom: 48, left: 40, right: 40 }, maxZoom: 16, duration, easing: EASE },
  );
}

export function CityMap({
  places,
  days,
  today,
  filter,
  setFilter,
  selected,
  setSelected,
  shown,
}: {
  /** Si la pestaña del mapa está a la vista: oculto, MapLibre mide cero y hay que redimensionar al volver. */
  shown: boolean;
  places: Place[];
  days: GuideDay[];
  today: DayKey | null;
  /**
   * El filtro y el sitio abierto viven en la guía y no aquí: así un «En el mapa»
   * de cualquier sección los cambia directamente, y el mapa solo mueve la cámara.
   */
  filter: MapFilter;
  setFilter: Dispatch<SetStateAction<MapFilter>>;
  selected: string | null;
  setSelected: Dispatch<SetStateAction<string | null>>;
}) {
  const { isDone } = useGuide();
  const box = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const markers = useRef(new Map<string, Marker>());
  /** El estilo puesto ahora, para no recargarlo si el tema no ha cambiado. */
  const appliedStyle = useRef<string | null>(null);

  const [nodes, setNodes] = useState<[string, HTMLElement][]>([]);
  const [ready, setReady] = useState(false);
  /** Sube cada vez que se carga un estilo: obliga a volver a poner la ruta. */
  const [styleRev, setStyleRev] = useState(0);
  const dark = useIsDark();
  const [panel, setPanel] = useState(false);
  const [full, setFull] = useState(false);

  const visible = useMemo(() => visiblePlaces(places, filter), [places, filter]);
  const visibleIds = useMemo(() => new Set(visible.map((p) => p.id)), [visible]);

  // La ruta solo tiene sentido con un día: con varios, la línea se cruzaría.
  const route = useMemo(() => {
    if (filter.days.length !== 1) return [];
    const day = days.find((d) => d.key === filter.days[0]);
    return day ? dayRoute(day.blocks, places) : [];
  }, [filter.days, days, places]);

  const routeIndex = useMemo(() => {
    const index = new Map<string, number>();
    route.forEach((p) => {
      if (p.cat !== "base" && !index.has(p.id)) index.set(p.id, index.size + 1);
    });
    return index;
  }, [route]);

  /** El orden en que se recorren las fichas con anterior/siguiente. */
  const order = useMemo(() => {
    const listed = visible.filter((p) => p.cat !== "base");
    return [...listed].sort((a, b) => {
      const ra = routeIndex.get(a.id) ?? 999;
      const rb = routeIndex.get(b.id) ?? 999;
      if (ra !== rb) return ra - rb;
      return CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat) || a.name.localeCompare(b.name);
    });
  }, [visible, routeIndex]);

  /* ── Arranque: el mapa y un marcador por sitio ─────────────────────────── */

  useEffect(() => {
    let cancelled = false;
    let map: MlMap | null = null;

    (async () => {
      const maplibre = await import("maplibre-gl");
      if (cancelled || !holder.current) return;
      // MapLibre busca su worker junto a su propio módulo, y una vez empaquetado
      // eso apunta al chunk equivocado. Así el bundler lo emite como fichero y
      // se le da la dirección buena.
      maplibre.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

      const m = new maplibre.Map({
        container: holder.current,
        style: (appliedStyle.current = styleFor(document.documentElement.classList.contains("dark"))),
        center: OLD_TOWN,
        zoom: 13.4,
        attributionControl: { compact: true },
        pitchWithRotate: false,
      });
      map = m;
      mapRef.current = m;

      m.addControl(new maplibre.NavigationControl({ showCompass: false }), "bottom-right");
      m.addControl(
        new maplibre.GeolocateControl({ trackUserLocation: true, positionOptions: { enableHighAccuracy: true } }),
        "bottom-right",
      );

      const els: [string, HTMLElement][] = places.map((p) => {
        const el = document.createElement("div");
        el.className = "relative";
        markers.current.set(
          p.id,
          new maplibre.Marker({ element: el, anchor: "center" }).setLngLat([p.lon, p.lat]).addTo(m),
        );
        return [p.id, el];
      });
      setNodes(els);

      const syncLabels = () => box.current?.classList.toggle("map-labels", m.getZoom() >= 15);
      m.on("zoom", syncLabels);
      syncLabels();

      m.on("click", (e) => {
        // Un clic en un marcador no es un clic en el mapa.
        if ((e.originalEvent.target as HTMLElement).closest(".map-pin")) return;
        setSelected(null);
      });

      // `style.load` salta al arrancar y otra vez tras cada `setStyle` (al cambiar
      // de tema): ahí se repinta con los tokens del tema nuevo y se rehace la
      // capa de la ruta, que se pierde con el estilo viejo.
      m.on("style.load", () => {
        retint(m);
        setStyleRev((v) => v + 1);
        setReady(true);
        const accent = cssToRgba("var(--color-accent)");
        if (!accent || m.getSource("route")) return;
        m.addSource("route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({
          id: "route-glow",
          type: "line",
          source: "route",
          paint: { "line-color": accent, "line-width": 10, "line-opacity": 0.18, "line-blur": 6 },
          layout: { "line-cap": "round", "line-join": "round" },
        });
        m.addLayer({
          id: "route",
          type: "line",
          source: "route",
          paint: { "line-color": accent, "line-width": 2.5, "line-dasharray": [2, 1.5] },
          layout: { "line-cap": "round", "line-join": "round" },
        });
      });
    })();

    const current = markers.current;
    return () => {
      cancelled = true;
      current.forEach((m) => m.remove());
      current.clear();
      map?.remove();
      mapRef.current = null;
    };
  }, [places, setSelected]);

  /* ── Lo que se ve, la ruta y el encuadre ───────────────────────────────── */

  useEffect(() => {
    markers.current.forEach((marker, id) => {
      marker.getElement().style.display = visibleIds.has(id) ? "" : "none";
    });
  }, [visibleIds, nodes]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource("route") as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features:
        route.length > 1
          ? [
              {
                type: "Feature",
                properties: {},
                geometry: { type: "LineString", coordinates: route.map((p) => [p.lon, p.lat]) },
              },
            ]
          : [],
    });
  }, [route, ready, styleRev]);

  // Cambiar de tema cambia el mapa base entero; el resto lo rehace `style.load`.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const next = styleFor(dark);
    if (appliedStyle.current === next) return;
    appliedStyle.current = next;
    map.setStyle(next, { diff: false });
  }, [dark, ready]);

  // Encuadrar al cambiar el filtro (y una vez al estar listo).
  const framedFor = useRef<string | null>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const key = JSON.stringify(filter);
    if (framedFor.current === key) return;
    const first = framedFor.current == null;
    framedFor.current = key;
    if (first && filter.days.length === 0) return; // la primera vista ya es el casco antiguo
    frame(map, visible, !first);
  }, [filter, visible, ready]);

  /* ── Selección ─────────────────────────────────────────────────────────── */

  const select = (id: string) => setSelected(id);

  // Abrir un sitio, venga de donde venga, centra la cámara en él.
  useEffect(() => {
    const place = selected ? places.find((p) => p.id === selected) : undefined;
    const map = mapRef.current;
    if (!place || !map || !ready) return;
    map.easeTo({
      center: [place.lon, place.lat],
      zoom: Math.max(map.getZoom(), 15),
      // Con la ficha abierta abajo, el punto se sube para que no quede tapado.
      offset: [0, window.innerWidth < 1024 ? -110 : 0],
      duration: reducedMotion() ? 0 : 700,
      easing: EASE,
    });
  }, [selected, ready, places]);


  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const id = requestAnimationFrame(() => map.resize());
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (selected) setSelected(null);
      else setFull(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [full, selected, shown, setSelected]);

  const active = selected ? places.find((p) => p.id === selected) : undefined;
  const at = active ? order.findIndex((p) => p.id === active.id) : -1;

  /** Cuántos sitios quedarían por categoría con el resto del filtro puesto. */
  const catCounts = useMemo(() => {
    const rest = visiblePlaces(places, { ...filter, cats: [] });
    const counts = new Map<PlaceCat, number>();
    for (const p of rest) if (p.cat !== "base") counts.set(p.cat, (counts.get(p.cat) ?? 0) + 1);
    return counts;
  }, [places, filter]);

  const filtered = filter.days.length + filter.cats.length + filter.tiers.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <div
        ref={box}
        className={cn(
          "relative isolate overflow-hidden border-border bg-surface",
          full
            ? "fixed inset-0 z-50 h-dvh rounded-none"
            : "-mx-4 h-[68dvh] min-h-[420px] scroll-mt-32 border-y sm:mx-0 sm:rounded-lg sm:border lg:h-[74vh]",
        )}
      >
        {/* Tamaño explícito: el CSS de MapLibre pone `position: relative` al contenedor y anularía un inset-0. */}
        <div ref={holder} className="h-full w-full" />

        {/* Los marcadores, pintados por React dentro de los nodos de MapLibre. */}
        {nodes.map(([id, el]) => {
          const p = places.find((x) => x.id === id)!;
          const Icon = CATS[p.cat].icon;
          const n = routeIndex.get(id);
          return createPortal(
            <>
              <button
                type="button"
                className="map-pin outline-none focus-visible:ring-2 focus-visible:ring-accent"
                style={catColor(p.cat)}
                data-cat={p.cat}
                data-tier={n ? "esencial" : p.tier}
                data-active={selected === id}
                data-done={isDone(id)}
                aria-label={p.name}
                onClick={(e) => {
                  e.stopPropagation();
                  select(id);
                }}
              >
                {n ? (
                  <span className="font-mono text-[0.62rem] font-bold leading-none">{n}</span>
                ) : p.tier === "esencial" || p.cat === "base" ? (
                  <Icon className="size-3.5" strokeWidth={2.4} />
                ) : null}
              </button>
              <span className="map-label">{p.name}</span>
            </>,
            el,
            id,
          );
        })}

        {/* ── Filtros, flotando arriba ─────────────────────────────────────── */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-2 bg-gradient-to-b from-bg/90 via-bg/50 to-transparent p-3 pb-8">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <div className="scrollbar-none flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
              <Chip on={filter.days.length === 0} onClick={() => setFilter((f) => ({ ...f, days: [] }))}>
                Todo
              </Chip>
              {days.map((d) => (
                <Chip
                  key={d.key}
                  on={filter.days.includes(d.key)}
                  onClick={() => setFilter((f) => ({ ...f, days: toggleIn(f.days, d.key) }))}
                >
                  {DAY_LABEL[d.key]}<span className="hidden sm:inline">&nbsp;{d.date.slice(8)}</span>
                  {today === d.key ? <span className="live-glow ml-1 size-1.5 rounded-full bg-accent" /> : null}
                </Chip>
              ))}
            </div>
            <IconButton label="Filtros" on={panel || filter.cats.length + filter.tiers.length > 0} onClick={() => setPanel((v) => !v)}>
              <ListFilter className="size-4" />
              {filter.cats.length + filter.tiers.length > 0 ? (
                <span className="tabular font-mono text-[0.6rem]">{filter.cats.length + filter.tiers.length}</span>
              ) : null}
            </IconButton>
            <IconButton label={full ? "Salir de pantalla completa" : "Pantalla completa"} onClick={() => setFull((v) => !v)}>
              {full ? <Minimize2 className="size-4" /> : <Expand className="size-4" />}
            </IconButton>
          </div>

          {panel ? (
            <div className="rise-in pointer-events-auto flex flex-col gap-3 rounded-lg border border-border bg-surface/95 p-3 backdrop-blur">
              <div className="flex flex-wrap gap-1.5">
                {(["esencial", "extra"] as Tier[]).map((t) => (
                  <Chip
                    key={t}
                    on={filter.tiers.includes(t)}
                    onClick={() => setFilter((f) => ({ ...f, tiers: toggleIn(f.tiers, t) }))}
                  >
                    {t === "esencial" ? "Esenciales" : "Extras"}
                  </Chip>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CAT_ORDER.map((cat) => {
                  const Icon = CATS[cat].icon;
                  const count = catCounts.get(cat) ?? 0;
                  return (
                    <button
                      key={cat}
                      type="button"
                      style={catColor(cat)}
                      aria-pressed={filter.cats.includes(cat)}
                      disabled={count === 0 && !filter.cats.includes(cat)}
                      onClick={() => setFilter((f) => ({ ...f, cats: toggleIn(f.cats, cat) }))}
                      className={cn(
                        "inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs outline-none",
                        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
                        "disabled:opacity-35",
                        filter.cats.includes(cat)
                          ? "border-[var(--c)] bg-[color-mix(in_oklch,var(--c)_16%,transparent)] text-foreground"
                          : "border-border text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Icon className="size-3.5 text-[var(--c)]" />
                      {CATS[cat].label}
                      <span className="tabular font-mono text-[0.6rem] text-muted-foreground">{count}</span>
                    </button>
                  );
                })}
              </div>
              {filtered ? (
                <button
                  type="button"
                  onClick={() => setFilter(EMPTY_FILTER)}
                  className="inline-flex items-center gap-1.5 self-start font-mono text-[0.6rem] uppercase tracking-[0.18em] text-muted-foreground outline-none hover:text-accent focus-visible:text-accent"
                >
                  <RotateCcw className="size-3" /> Quitar filtros
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* ── La ficha del sitio ───────────────────────────────────────────── */}
        {active ? (
          <div
            key={active.id}
            className={cn(
              "rise-in absolute z-20 flex flex-col overflow-hidden border-border bg-surface/95 backdrop-blur",
              "inset-x-0 bottom-0 max-h-[58%] rounded-t-xl border-t",
              "lg:inset-x-auto lg:bottom-4 lg:left-4 lg:max-h-[calc(100%-7rem)] lg:w-[25rem] lg:rounded-xl lg:border",
            )}
          >
            <div className="flex items-center gap-1 border-b border-border px-2 py-1.5">
              <span className="mx-auto h-1 w-10 rounded-full bg-border lg:hidden" aria-hidden />
            </div>
            <div className="absolute right-2 top-2 flex gap-1">
              <IconButton label="Anterior" disabled={at <= 0} onClick={() => select(order[at - 1].id)}>
                <ChevronLeft className="size-4" />
              </IconButton>
              <IconButton label="Siguiente" disabled={at < 0 || at >= order.length - 1} onClick={() => select(order[at + 1].id)}>
                <ChevronRight className="size-4" />
              </IconButton>
              <IconButton label="Cerrar" onClick={() => setSelected(null)}>
                <X className="size-4" />
              </IconButton>
            </div>
            <div className="overflow-y-auto px-4 pb-5 pt-4">
              {routeIndex.get(active.id) ? (
                <p className="pb-1 font-mono text-[0.55rem] uppercase tracking-[0.22em] text-accent">
                  Parada {routeIndex.get(active.id)} de {routeIndex.size} · {DAY_LABEL[filter.days[0]]}
                </p>
              ) : null}
              <PlaceCard place={active} onMap={false} />
            </div>
          </div>
        ) : null}
      </div>

      {/* ── La lista de lo que hay en el mapa ──────────────────────────────── */}
      <MapList order={order} selected={selected} onPick={(id) => {
        select(id);
        box.current?.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
      }} routeIndex={routeIndex} />
    </div>
  );
}

function MapList({
  order,
  selected,
  routeIndex,
  onPick,
}: {
  order: Place[];
  selected: string | null;
  routeIndex: Map<string, number>;
  onPick: (id: string) => void;
}) {
  const { isDone } = useGuide();
  if (order.length === 0) {
    return (
      <p className="dot-grid rounded-lg border border-border px-5 py-8 text-center font-editorial text-sm text-muted-foreground">
        Nada con esta combinación de filtros. Quita alguno para volver a ver sitios.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="font-mono text-[0.58rem] uppercase tracking-[0.28em] text-muted-foreground">
        <span className="tabular text-foreground">{order.length}</span> sitios en el mapa
      </p>
      <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {order.map((p) => {
          const Icon = CATS[p.cat].icon;
          const n = routeIndex.get(p.id);
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onPick(p.id)}
                style={catColor(p.cat)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left outline-none",
                  "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
                  selected === p.id ? "border-[var(--c)] bg-surface-2" : "border-border bg-surface hover:bg-surface-2",
                  isDone(p.id) && "opacity-50",
                )}
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[color-mix(in_oklch,var(--c)_18%,transparent)] text-[var(--c)]">
                  {n ? <span className="font-mono text-[0.65rem] font-bold">{n}</span> : <Icon className="size-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-sm", isDone(p.id) && "line-through")}>{p.name}</span>
                  <span className="block truncate font-mono text-[0.55rem] uppercase tracking-[0.16em] text-muted-foreground">
                    {p.area}
                    {p.tier === "esencial" ? " · esencial" : ""}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 font-mono text-[0.62rem] uppercase tracking-[0.16em] outline-none backdrop-blur",
        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
        on
          ? "border-accent bg-accent text-accent-foreground"
          : "border-border bg-surface/85 text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function IconButton({
  label,
  on = false,
  disabled,
  onClick,
  children,
}: {
  label: string;
  on?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 min-w-9 shrink-0 items-center justify-center gap-1 rounded-full border px-2 outline-none backdrop-blur",
        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-30",
        on ? "border-accent text-accent" : "border-border bg-surface/85 text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
