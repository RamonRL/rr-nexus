import { writeFileSync } from "node:fs";

/**
 * Hornea el mapa de Formentera: baja la geografía de OpenStreetMap y escribe
 * `src/components/viajes/formentera-geo.ts` con los paths ya proyectados.
 *
 * Se corre a mano y su resultado vive en el repo. En ejecución no hay red, ni
 * tiles, ni librería de mapas: la isla es un string de SVG.
 *
 *   node scripts/build-formentera-map.mjs
 */

/**
 * El encuadre: la isla y s'Espalmador.
 *
 * s'Espardell queda deliberadamente fuera —está más al norte, no hay nada del
 * plan en él y estirar el mapa hasta ahí solo encoge Formentera.
 */
const FRAME = { north: 38.7985, south: 38.6395, west: 1.379, east: 1.586 };

/** Ancho del viewBox. El alto sale de la proporción real. */
const WIDTH = 1000;

/** Tolerancia de simplificación, en unidades del viewBox (~1,6 m cada una). */
const TOLERANCE = 1;

const TOWNS = [
  "La Savina, Formentera",
  "Sant Francesc Xavier, Formentera",
  "Sant Ferran de ses Roques, Formentera",
  "Es Pujols, Formentera",
  "El Pilar de la Mola, Formentera",
];

/**
 * Los tres extremos que tienen que caer donde deben.
 * Si la proyección se rompe, el mapa se sigue dibujando —solo que mal—, así que
 * esto es lo único que lo detecta.
 */
const CONTROL = [
  { name: "Far de la Mola", lat: 38.6598, lon: 1.5847, expect: "este" },
  { name: "Cap de Barbaria", lat: 38.6416, lon: 1.3898, expect: "sur" },
  { name: "La Savina", lat: 38.7325, lon: 1.409, expect: "norte" },
];

const UA = "rr-nexus/1.0 (mapa personal de un viaje)";

async function nominatim(query, polygon = false) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "1");
  if (polygon) url.searchParams.set("polygon_geojson", "1");
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`Nominatim ${res.status} para "${query}"`);
  const [hit] = await res.json();
  // Nominatim pide un segundo entre peticiones y lo pide en serio.
  await new Promise((r) => setTimeout(r, 1200));
  if (!hit) throw new Error(`Nominatim no encuentra "${query}"`);
  return hit;
}

async function overpass(query) {
  const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ data: query }),
  });
  if (!res.ok) throw new Error(`Overpass ${res.status}`);
  return (await res.json()).elements;
}

/* ── Geometría ───────────────────────────────────────────────────────────── */

const latMid = (FRAME.north + FRAME.south) / 2;
const KX = Math.cos((latMid * Math.PI) / 180);
const SCALE = WIDTH / ((FRAME.east - FRAME.west) * KX);
const HEIGHT = Math.round((FRAME.north - FRAME.south) * SCALE);

/** Equirrectangular con corrección de coseno: a veinte kilómetros no se
 *  distingue de una Mercator y cabe en dos líneas. */
const project = (lat, lon) => [(lon - FRAME.west) * KX * SCALE, (FRAME.north - lat) * SCALE];

const inFrame = ([lat, lon]) =>
  lat >= FRAME.south && lat <= FRAME.north && lon >= FRAME.west && lon <= FRAME.east;

/** Douglas–Peucker. Sin dependencia: son veinte líneas y no cambia nunca. */
function simplify(points, tolerance) {
  if (points.length < 3) return points;

  const [ax, ay] = points[0];
  const [bx, by] = points[points.length - 1];
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;

  let worst = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const [px, py] = points[i];
    const d = Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
    if (d > worst) {
      worst = d;
      index = i;
    }
  }

  if (worst <= tolerance) return [points[0], points[points.length - 1]];
  return [
    ...simplify(points.slice(0, index + 1), tolerance),
    ...simplify(points.slice(index), tolerance).slice(1),
  ];
}

/**
 * Un anillo cerrado no se puede simplificar de un tirón: el primer punto y el
 * último son el mismo, la recta entre ellos mide cero y todo el contorno queda
 * "a distancia cero" de ella. La isla entera se reducía a cuatro puntos.
 * Se parte por el punto más lejano al primero y se simplifica cada mitad.
 */
function simplifyClosed(points, tolerance) {
  const ring = points.slice(0, -1);
  if (ring.length < 4) return points;

  const [ax, ay] = ring[0];
  let far = 0;
  let best = -1;
  for (let i = 1; i < ring.length; i += 1) {
    const d = Math.hypot(ring[i][0] - ax, ring[i][1] - ay);
    if (d > best) {
      best = d;
      far = i;
    }
  }

  const first = simplify(ring.slice(0, far + 1), tolerance);
  const second = simplify([...ring.slice(far), ring[0]], tolerance);
  return [...first, ...second.slice(1)];
}

const round = (n) => Math.round(n * 10) / 10;

function toPath(rings, { close }) {
  return rings
    .map(
      (ring) =>
        `M${ring.map(([x, y]) => `${round(x)},${round(y)}`).join("L")}${close ? "Z" : ""}`,
    )
    .join("");
}

/** De coordenadas geográficas a un trazo proyectado y simplificado. */
function ring(coords, order = "lonlat") {
  const projected = coords.map((c) =>
    order === "lonlat" ? project(c[1], c[0]) : project(c.lat, c.lon),
  );
  const [fx, fy] = projected[0];
  const [lx, ly] = projected[projected.length - 1];
  const closed = Math.hypot(lx - fx, ly - fy) < 0.01;
  return closed ? simplifyClosed(projected, TOLERANCE) : simplify(projected, TOLERANCE);
}

/* ── La descarga ─────────────────────────────────────────────────────────── */

console.log("Bajando la costa…");
const island = await nominatim("Formentera", true);
const polygons = island.geojson.coordinates.map((p) => p[0]);

const kept = polygons.filter(
  (poly) => poly.length >= 20 && poly.every(([lon, lat]) => inFrame([lat, lon])),
);
const [coast, ...islets] = kept.sort((a, b) => b.length - a.length);
console.log(
  `  ${polygons.length} polígonos · ${kept.length} dentro del encuadre · costa ${coast.length} puntos`,
);

console.log("Bajando los estanys…");
const lagoons = await overpass(`[out:json][timeout:60];
  (way["natural"="water"]["name"~"Estany",i](38.69,1.39,38.76,1.47););
  out geom;`);
console.log(`  ${lagoons.length} láminas de agua: ${lagoons.map((w) => w.tags.name).join(", ")}`);

console.log("Bajando la carretera…");
const road = await overpass(`[out:json][timeout:60];
  (way["ref"~"^PM-8"](38.63,1.37,38.81,1.60););
  out geom;`);
console.log(`  ${road.length} tramos de la PM-820`);

console.log("Geocodificando los pueblos…");
const towns = [];
for (const name of TOWNS) {
  const hit = await nominatim(name);
  const [x, y] = project(Number(hit.lat), Number(hit.lon));
  towns.push({ name: name.split(",")[0], x: round(x), y: round(y) });
  console.log(`  ${towns.at(-1).name} → ${towns.at(-1).x},${towns.at(-1).y}`);
}

/* ── La comprobación ─────────────────────────────────────────────────────── */

for (const c of CONTROL) {
  const [x, y] = project(c.lat, c.lon);
  const ok =
    x >= 0 &&
    x <= WIDTH &&
    y >= 0 &&
    y <= HEIGHT &&
    (c.expect === "este" ? x > WIDTH * 0.9 : true) &&
    (c.expect === "sur" ? y > HEIGHT * 0.9 : true) &&
    (c.expect === "norte" ? y < HEIGHT * 0.45 : true);
  if (!ok) {
    throw new Error(
      `La proyección no cuadra: ${c.name} (${c.expect}) cae en ${round(x)},${round(y)} de ${WIDTH}×${HEIGHT}`,
    );
  }
  console.log(`  ✓ ${c.name} en ${round(x)},${round(y)}`);
}

/* ── El fichero ──────────────────────────────────────────────────────────── */

const coastPath = toPath([ring(coast)], { close: true });
const isletsPath = toPath(islets.map((p) => ring(p)), { close: true });
const lagoonsPath = toPath(
  lagoons.map((w) => ring(w.geometry, "latlon")),
  { close: true },
);
const roadPath = toPath(
  road.map((w) => ring(w.geometry, "latlon")),
  { close: false },
);

const out = `// GENERADO por scripts/build-formentera-map.mjs — no editar a mano.
//
// La geografía de Formentera de OpenStreetMap, proyectada a unidades de SVG.
// Vive en el repo para que dibujar la isla no cueste ni una petición de red.

/** El lienzo. Alto y ancho salen de la proporción real de la isla. */
export const VIEW = { w: ${WIDTH}, h: ${HEIGHT} } as const;

/** El encuadre geográfico y la escala, para proyectar los puntos del plan. */
export const FRAME = {
  north: ${FRAME.north},
  south: ${FRAME.south},
  west: ${FRAME.west},
  east: ${FRAME.east},
  kx: ${KX.toFixed(6)},
  scale: ${SCALE.toFixed(3)},
} as const;

/** La costa de Formentera. */
export const COAST = "${coastPath}";

/** s'Espalmador y los islotes que caen dentro del encuadre. */
export const ISLETS = "${isletsPath}";

/** Estany Pudent y Estany des Peix. */
export const LAGOONS = "${lagoonsPath}";

/** La PM-820, de La Savina a El Pilar de la Mola. Cada tramo, un subpath. */
export const ROAD = "${roadPath}";

/** Los cinco pueblos, para orientarse. */
export const TOWNS = ${JSON.stringify(towns)} as const;
`;

writeFileSync("src/components/viajes/formentera-geo.ts", out);

const count = (s) => (s.match(/,/g) ?? []).length;
console.log(
  `\nEscrito src/components/viajes/formentera-geo.ts · ${(out.length / 1024).toFixed(1)} KB`,
);
console.log(
  `  costa ${coast.length} → ${count(coastPath)} puntos · islotes ${count(isletsPath)} · estanys ${count(lagoonsPath)} · carretera ${count(roadPath)}`,
);
