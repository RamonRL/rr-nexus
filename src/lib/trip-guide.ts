/**
 * Lógica pura de las guías de viaje (Zúrich y las que vengan).
 *
 * Una guía es contenido cerrado —investigado y escrito una vez— y no filas de
 * la base de datos: lo único que cambia durante el viaje es qué se ha hecho ya,
 * y eso vive aparte, en `trip_checks`. Aquí solo hay tipos y funciones sin reloj:
 * el «ahora» siempre entra por parámetro.
 */

export type DayKey = "jue" | "vie" | "sab" | "dom";

/** El tipo de sitio. Decide el color del marcador y la fila de filtros del mapa. */
export type PlaceCat =
  | "base"
  | "visita"
  | "mirador"
  | "mercadillo"
  | "experiencia"
  | "museo"
  | "comer"
  | "dulce"
  | "bebida"
  | "transporte"
  | "excursion";

/** Esencial está en el plan; extra es para los huecos o si sobra tiempo. */
export type Tier = "esencial" | "extra";

export type FoodSection =
  | "desayuno"
  | "suizo"
  | "fondue"
  | "rapido"
  | "dulce"
  | "especial"
  | "bares";

/** Precio de un plato principal: 1 < 25 CHF · 2 25–40 · 3 40–60 · 4 > 60. */
export type PriceTier = 1 | 2 | 3 | 4;

export type Food = {
  section: FoodSection;
  tier: PriceTier;
  /** Qué pedir. */
  order: string;
  /** Si abre el domingo 20: en Zúrich muchos sitios cierran en domingo. */
  sunday: boolean;
  /** Si en diciembre hay que reservar. */
  reserve?: boolean;
};

/** Horas de apertura por día del viaje, en horas decimales (21.5 = 21:30). Nulo = cerrado. */
export type OpenHours = Partial<Record<DayKey, [number, number] | null>>;

export type Place = {
  id: string;
  name: string;
  cat: PlaceCat;
  lat: number;
  lon: number;
  area: string;
  tier: Tier;
  /** Los días en que el plan pasa por aquí (o lo sugiere para comer). */
  days?: DayKey[];
  /** Precio por persona, ya escrito para leerlo. */
  price?: string;
  /** Cuánto merece pagarlo: 1 solo si os pilla de paso · 2 bien · 3 imprescindible. */
  worth?: 1 | 2 | 3;
  hours?: string;
  /** Horario estructurado para el «abierto ahora». */
  open?: OpenHours;
  blurb: string;
  tip?: string;
  link?: string;
  /** Hay que reservar antes de ir. */
  book?: boolean;
  food?: Food;
};

export type BlockKind = "visita" | "comida" | "traslado" | "vuelo" | "libre";

export type Block = {
  at: string;
  kind: BlockKind;
  title: string;
  text?: string;
  /** El sitio principal del bloque, para encenderlo en el mapa. */
  place?: string;
  /** Huecos de comida: opciones según la zona, por id de sitio. */
  options?: string[];
  cost?: string;
};

export type GuideDay = {
  key: DayKey;
  date: string;
  short: string;
  title: string;
  mood: string;
  blocks: Block[];
  /** Un plan alternativo para el mismo día (el sábado fuera de Zúrich). */
  alt?: { label: string; verdict: string; blocks: Block[] };
};

/* ── El día del viaje ────────────────────────────────────────────────────── */

/** Qué día del viaje es una fecha, o nulo si cae fuera. */
export function dayKeyFor(date: string, days: Pick<GuideDay, "key" | "date">[]): DayKey | null {
  return days.find((d) => d.date === date)?.key ?? null;
}

/* ── Filtros del mapa ────────────────────────────────────────────────────── */

export type MapFilter = {
  /** Vacío = todos los días; si no, los días marcados (combinables). */
  days: DayKey[];
  /** Vacío = todas las categorías. */
  cats: PlaceCat[];
  /** Vacío = esenciales y extras. */
  tiers: Tier[];
};

export const EMPTY_FILTER: MapFilter = { days: [], cats: [], tiers: [] };

/**
 * Qué sitios se ven con un filtro.
 *
 * Las tres dimensiones se cruzan con un Y, y dentro de cada una con un O:
 * «viernes o sábado» y «comer o dulces» y «esencial». El hotel se ve siempre:
 * es el punto desde el que se lee todo lo demás.
 */
export function visiblePlaces(places: Place[], f: MapFilter): Place[] {
  return places.filter((p) => {
    if (p.cat === "base") return true;
    if (f.days.length > 0 && !(p.days ?? []).some((d) => f.days.includes(d))) return false;
    if (f.cats.length > 0 && !f.cats.includes(p.cat)) return false;
    if (f.tiers.length > 0 && !f.tiers.includes(p.tier)) return false;
    return true;
  });
}

/** Añade o quita un valor de una lista de filtro, sin mutarla. */
export function toggleIn<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/**
 * La ruta de un día: los sitios del itinerario en el orden en que se pisan.
 *
 * Se recorren los bloques tal cual —no los sitios— porque el orden de verdad es
 * el de la agenda. Un sitio que aparece dos veces (el hotel por la mañana y por
 * la noche) cuenta las dos: la línea vuelve a casa.
 */
export function dayRoute(blocks: Block[], places: Place[]): Place[] {
  const byId = new Map(places.map((p) => [p.id, p]));
  const route: Place[] = [];
  for (const block of blocks) {
    const place = block.place ? byId.get(block.place) : undefined;
    if (place && route.at(-1)?.id !== place.id) route.push(place);
  }
  return route;
}

/* ── Abierto ahora ───────────────────────────────────────────────────────── */

/**
 * Si algo está abierto a una hora decimal de un día del viaje.
 *
 * Un cierre «a las 24» o pasada la medianoche se escribe como 24+ (0:30 = 24.5)
 * y se compara tal cual: lo que importa durante el viaje es la tarde-noche, y
 * así no hay que partir el horario en dos días.
 */
export function isOpenAt(open: OpenHours | undefined, day: DayKey, hour: number): boolean {
  const span = open?.[day];
  if (!span) return false;
  return hour >= span[0] && hour < span[1];
}

/** `[11, 21.5]` → «11:00–21:30». */
export function formatSpan(span: [number, number] | null | undefined): string {
  if (!span) return "Cerrado";
  const hhmm = (h: number) => {
    const whole = Math.floor(h) % 24;
    const minutes = Math.round((h - Math.floor(h)) * 60);
    return `${String(whole).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  };
  return `${hhmm(span[0])}–${hhmm(span[1])}`;
}

/** La hora decimal de un `HH:MM`. */
export function hourOf(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h + m / 60;
}
