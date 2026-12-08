"use client";

import {
  ArrowLeft,
  CalendarDays,
  ClipboardCheck,
  Map as MapIcon,
  Sparkles,
  TramFront,
  TreePine,
  UtensilsCrossed,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, useEffect, useState, useSyncExternalStore } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CityMap } from "@/components/viajes/guia/CityMap";
import { GuideProvider } from "@/components/viajes/guia/context";
import { FoodSection } from "@/components/viajes/guia/FoodSection";
import { PrepSection, TransportSection } from "@/components/viajes/guia/InfoSections";
import { ExtrasSection, MarketsSection } from "@/components/viajes/guia/MarketsSection";
import { PlanSection } from "@/components/viajes/guia/PlanSection";
import {
  BOOKINGS,
  DAYS,
  DISHES,
  FACTS,
  FARES,
  FOOD_NOTES,
  MARKET_NOTES,
  MARKETS,
  PACKING,
  PLACES,
  ROUTES,
  SCENARIOS,
  TRANSPORT_TIPS,
  TRIP,
} from "@/content/viajes/zurich";
import { type DayKey, dayKeyFor, EMPTY_FILTER, type MapFilter, visiblePlaces } from "@/lib/trip-guide";
import { cn } from "@/rr-design/components/cn";
import banner from "../../../../images/banner_horizontal.png";

/**
 * La guía de Zúrich: un plan para seguir con el móvil en la mano.
 *
 * Siete pestañas en una barra pegada arriba, porque en el móvil lo que se busca
 * es saltar —«¿dónde comemos por aquí?», «¿a qué hora sale el bus?»— y no hacer
 * scroll por una página infinita. La pestaña va en el hash, así que un enlace a
 * `#mapa` abre el mapa.
 */

const TABS = [
  { id: "plan", label: "Plan", icon: CalendarDays },
  { id: "mapa", label: "Mapa", icon: MapIcon },
  { id: "comer", label: "Comer", icon: UtensilsCrossed },
  { id: "mercadillos", label: "Mercadillos", icon: TreePine },
  { id: "extras", label: "Extras", icon: Sparkles },
  { id: "moverse", label: "Moverse", icon: TramFront },
  { id: "antes", label: "Antes de ir", icon: ClipboardCheck },
] as const;

type Tab = (typeof TABS)[number]["id"];

/**
 * La pestaña ES el hash: `#mapa` abre el mapa, y el botón de atrás del móvil
 * vuelve a la pestaña anterior, que es lo que la mano espera.
 */
const onHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const readTab = (): Tab => {
  const h = window.location.hash.slice(1);
  return TABS.some((t) => t.id === h) ? (h as Tab) : "plan";
};

const CLOCK = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Zurich",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function ZurichGuide({
  tripId,
  checks,
  today: todayDate,
  now: serverNow,
  shared = false,
}: {
  /** La versión del enlace compartido: sin volver a Viajes ni marcar nada. */
  shared?: boolean;
  tripId: number;
  checks: string[];
  today: string;
  now: string;
}) {
  const today = dayKeyFor(todayDate, DAYS);
  const tab = useSyncExternalStore(onHash, readTab, () => "plan" as Tab);
  const [day, setDay] = useState<DayKey>(today ?? "jue");
  const [mapSeen, setMapSeen] = useState(false);
  const [mapFilter, setMapFilter] = useState<MapFilter>(today ? { ...EMPTY_FILTER, days: [today] } : EMPTY_FILTER);
  const [mapSelected, setMapSelected] = useState<string | null>(null);
  const [now, setNow] = useState(serverNow);

  // El «ahora» del itinerario se mueve solo mientras la página está abierta.
  useEffect(() => {
    if (!today) return;
    const id = setInterval(() => setNow(CLOCK.format(new Date())), 60_000);
    return () => clearInterval(id);
  }, [today]);

  function go(next: Tab) {
    // Una vez abierto, el mapa se queda montado aunque se cambie de pestaña.
    if (tab === "mapa" || next === "mapa") setMapSeen(true);
    if (next !== tab) {
      // pushState no avisa: se lanza el hashchange a mano para que la pestaña cambie.
      history.pushState(null, "", `#${next}`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function showOnMap(id: string) {
    go("mapa");
    // Si el filtro de ahora lo esconde, se quita: lo pedido tiene que verse.
    if (!visiblePlaces(PLACES, mapFilter).some((p) => p.id === id)) setMapFilter(EMPTY_FILTER);
    setMapSelected(id);
  }

  function showRoute(d: DayKey) {
    go("mapa");
    setMapSelected(null);
    setMapFilter({ ...EMPTY_FILTER, days: [d] });
  }

  return (
    <GuideProvider tripId={tripId} places={PLACES} checks={checks} showOnMap={showOnMap} readOnly={shared}>
      <div className="trip-guide flex flex-col gap-6" style={{ "--mod": "var(--module-viajes)" } as CSSProperties}>
        <header className="relative">
          {shared ? null : (
            <Link
              href="/viajes"
              className="mb-5 inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ArrowLeft className="size-3.5" />
              Viajes
            </Link>
          )}
          {/* El banner ya lleva el nombre y las fechas: es la cabecera entera. A
              sangre en el móvil, para que el texto de la imagen se lea grande. */}
          <div className="relative -mx-4 overflow-hidden sm:mx-0 sm:rounded-lg sm:border sm:border-border">
            <Image
              src={banner}
              alt="Zúrich, del 17 al 20 de diciembre: el Limmat de noche con el Fraumünster y el Grossmünster iluminados"
              priority
              placeholder="blur"
              sizes="(min-width: 1152px) 1152px, 100vw"
              className="h-auto w-full"
            />
            <h1 className="sr-only">Zúrich, del 17 al 20 de diciembre de 2026</h1>
            {shared ? (
              // La compartida no tiene la cabecera de la app: el botón del tema va aquí.
              <ThemeToggle className="absolute right-2 top-2 bg-bg/70 text-foreground backdrop-blur hover:bg-bg/90 sm:right-3 sm:top-3" />
            ) : null}
          </div>
        </header>

        <nav
          aria-label="Secciones del viaje"
          // Justo debajo de la cabecera del shell (52 px + su borde + la muesca), que también es sticky.
          // En la compartida no hay shell: solo la muesca.
          className={cn(
            "sticky z-20 -mx-4 border-b border-border bg-bg/95 px-4 backdrop-blur sm:mx-0 sm:rounded-lg sm:border sm:px-2",
            shared ? "top-[env(safe-area-inset-top,0px)]" : "top-[calc(3.25rem_+_1px_+_env(safe-area-inset-top,0px))]",
          )}
        >
          <ul className="scrollbar-none flex gap-1 overflow-x-auto py-2">
            {TABS.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => go(t.id)}
                  aria-current={tab === t.id ? "page" : undefined}
                  className={cn(
                    "relative inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-md px-3 font-mono text-[0.66rem] uppercase tracking-[0.14em] outline-none",
                    "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
                    tab === t.id ? "bg-surface-2 text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <t.icon className={cn("size-4", tab === t.id && "text-mod")} />
                  {t.label}
                  {tab === t.id ? <span className="absolute inset-x-3 -bottom-2 h-0.5 rounded-full bg-accent" /> : null}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div key={tab} className={cn("page-in", tab === "mapa" && "hidden")}>
          {tab === "plan" ? (
            <PlanSection days={DAYS} day={day} onDay={setDay} today={today} now={now} sun={TRIP.sun} onRoute={showRoute} />
          ) : null}
          {tab === "comer" ? <FoodSection places={PLACES} notes={FOOD_NOTES} dishes={DISHES} /> : null}
          {tab === "mercadillos" ? <MarketsSection ids={MARKETS} notes={MARKET_NOTES} today={today} now={now} /> : null}
          {tab === "extras" ? <ExtrasSection places={PLACES} /> : null}
          {tab === "moverse" ? (
            <TransportSection scenarios={SCENARIOS} routes={ROUTES} fares={FARES} tips={TRANSPORT_TIPS} people={TRIP.people} />
          ) : null}
          {tab === "antes" ? <PrepSection bookings={BOOKINGS} packing={PACKING} facts={FACTS} trip={TRIP} /> : null}
        </div>

        {/* El mapa se monta la primera vez que se abre y luego se queda: arrancar
            MapLibre y bajar las teselas otra vez en cada cambio de pestaña sería
            tirar datos móviles. */}
        {mapSeen || tab === "mapa" ? (
          <div className={tab === "mapa" ? "" : "hidden"}>
            <CityMap places={PLACES} days={DAYS} today={today} filter={mapFilter}
              setFilter={setMapFilter}
              selected={mapSelected}
              setSelected={setMapSelected}
              shown={tab === "mapa"} />
          </div>
        ) : null}
      </div>
    </GuideProvider>
  );
}
