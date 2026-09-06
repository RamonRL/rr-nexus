import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";

/**
 * Comprueba que cada sitio del viaje cae donde dice caer.
 *
 * Un punto mal puesto se dibuja igual de bien que uno bien puesto, así que esto
 * es lo único que lo detecta: proyecta cada coordenada y mira si cae dentro de
 * la costa. Una playa a treinta metros de la orilla está bien —el nodo de OSM
 * es la línea del agua—; a ciento veinticinco, no, y así se cazó Vogamarí.
 *
 *   node scripts/check-formentera-pins.mjs
 */

const src = readFileSync("src/components/viajes/formentera-geo.ts", "utf8");
const F = JSON.parse(
  src
    .match(/export const FRAME = (\{[\s\S]*?\}) as const/)[1]
    .replace(/(\w+):/g, '"$1":')
    .replace(/,(\s*\})/g, "$1"),
);
const rings = [];
for (const name of ["COAST", "ISLETS"]) {
  const d = src.match(new RegExp(`export const ${name} = "([^"]*)"`))[1];
  for (const sub of d.split("M").filter(Boolean)) {
    rings.push(sub.replace("Z", "").split("L").map((p) => p.split(",").map(Number)));
  }
}

const inside = (x, y, ring) => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

/** Metros por unidad del lienzo, para decir cuánto se sale un punto. */
const METRES = 111320 / F.scale;

const distanceToRing = (x, y, ring) => {
  let best = Infinity;
  for (let i = 1; i < ring.length; i += 1) {
    const [x1, y1] = ring[i - 1];
    const [x2, y2] = ring[i];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)));
  }
  return best;
};

const db = createClient({ url: "file:./data/rr-nexus.db" });
const rows = (
  await db.execute("select title, lat, lon from trip_items where lat is not null order by position")
).rows;

let land = 0;
for (const r of rows) {
  const x = (r.lon - F.west) * F.kx * F.scale;
  const y = (F.north - r.lat) * F.scale;
  if (x < 0 || x > 1000 || y < 0 || y > 984) {
    console.log(`  fuera del encuadre  ${r.title}`);
    continue;
  }
  const on = rings.some((ring) => inside(x, y, ring));
  const gap = Math.min(...rings.map((ring) => distanceToRing(x, y, ring))) * METRES;
  if (on) land += 1;
  else console.log(`  EN EL MAR a ${gap.toFixed(0)} m  ${r.title}`);
}
console.log(`\n${land} de ${rows.length} caen en tierra`);
