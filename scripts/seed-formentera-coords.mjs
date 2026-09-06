import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";

/**
 * Coloca en el mapa lo que ya está en el viaje.
 *
 * Casi todas las coordenadas salen de OpenStreetMap consultado por nombre y
 * comprobadas contra la costa: el faro de la Mola cae al este, el cabo de
 * Barbaria al sur, y la playa de Llevant en el lado este de la península de
 * Trucadors, que ahí mide doscientos metros de ancho.
 *
 * Las cuatro marcadas `≈` no están en OSM (son chiringuitos) y van al centro de
 * su zona, que es lo honesto: sitúan el sitio en la isla sin fingir un portal.
 *
 * Solo escribe donde `lat` está vacía, así que volver a correrlo no pisa nada
 * que Ramon haya movido con un enlace.
 *
 *   node scripts/seed-formentera-coords.mjs         # base local
 *   node scripts/seed-formentera-coords.mjs turso   # producción
 */

const SLUG = "formentera-2026";

/** título · lat · lon */
const PLACES = [
  // ── Lo confirmado ───────────────────────────────────────────────────────
  ["Vuelo Barcelona → Ibiza", 41.29694, 2.07905], //            El Prat
  ["Aeropuerto de Ibiza → Estació Marítima", 38.87295, 1.37037],
  ["Ferry Ibiza → La Savina", 38.91243, 1.43525], //            Estació Marítima de Ibiza
  ["La Savina → Es Ca Marí", 38.7317, 1.41695],
  ["Recogida de la moto", 38.68877, 1.4647], //                 Es Ca Marí
  ["Check-in Estudios Lesley – Es Pi", 38.68877, 1.4647],
  ["Check-out", 38.68877, 1.4647],
  ["Devolver la moto", 38.68877, 1.4647],
  ["Es Ca Marí → La Savina", 38.68877, 1.4647],
  ["Ferry La Savina → Ibiza", 38.7317, 1.41695],
  ["Puerto de Ibiza → aeropuerto", 38.91243, 1.43525],
  ["Vuelo Ibiza → Barcelona", 38.87295, 1.37037],

  // ── Playas ──────────────────────────────────────────────────────────────
  ["Ses Illetes", 38.75969, 1.4358],
  ["Platja de Llevant", 38.755, 1.4372],
  ["Cala Saona", 38.69282, 1.39154],
  ["Platja de Migjorn", 38.68501, 1.45532],
  ["Es Caló des Mort", 38.65966, 1.51771],
  ["Cala en Baster", 38.70363, 1.47531],
  ["Ses Platgetes", 38.67882, 1.51362],
  ["Platja de Tramuntana", 38.7315, 1.4485], //                 ≈ costa norte, entre ses Canyes y sa Roqueta
  ["Illa de s'Espalmador", 38.78622, 1.42527],

  // ── Sitios ──────────────────────────────────────────────────────────────
  ["Faro des Cap de Barbaria", 38.64155, 1.38984],
  ["Cova Foradada", 38.64126, 1.38874],
  ["Torre des Garroveret", 38.64371, 1.39661],
  ["Faro de la Mola", 38.66333, 1.58376],
  ["Molí Vell de la Mola", 38.66594, 1.55959],
  ["Sant Francesc Xavier", 38.7054, 1.42844],
  ["Sant Ferran de ses Roques", 38.7075, 1.45769],
  ["Estany Pudent", 38.72495, 1.43761],
  ["Estany des Peix", 38.729, 1.4165],
  ["Camí de sa Pujada", 38.67022, 1.54237],
  ["Ses Salines", 38.73522, 1.43617],

  // ── Comer y cenar ───────────────────────────────────────────────────────
  ["Juan y Andrea", 38.75401, 1.43338],
  ["Es Molí de Sal", 38.7465, 1.43207],
  ["Beso Beach", 38.73932, 1.4299],
  ["Big Sur", 38.73779, 1.44442], //                            ≈ playa de Llevant
  ["Es Còdol Foradat", 38.67846, 1.48659],
  ["Vogamarí", 38.6836, 1.472], //                              ≈ Migjorn, sobre la orilla
  ["Blue Bar", 38.6809, 1.48088],
  ["Piratabus", 38.66767, 1.50746],
  ["Can Carlos", 38.70294, 1.42779],
  ["Can Forn", 38.70787, 1.45882],
  ["El Mirador", 38.66949, 1.52944],
  ["Caminito", 38.7228, 1.457], //                              ≈ Es Pujols
  ["Pequeña Isla", 38.6698, 1.555], //                          ≈ El Pilar de la Mola
  ["Fonda Pepe", 38.70723, 1.45855],

  // ── Planes ──────────────────────────────────────────────────────────────
  ["Alquilar moto en La Savina", 38.7317, 1.41695],
  ["Mercadillo de La Mola", 38.66963, 1.55502],
  ["Atardecer en Cap de Barbaria", 38.64155, 1.38984],
  ["Barco a Espalmador", 38.7317, 1.41695], //                  sale de La Savina
  ["Snorkel sobre la posidonia", 38.67882, 1.51362],
  ["Paddle surf en Estany des Peix", 38.729, 1.4165],
  ["Puesta de sol en Cala Saona", 38.69282, 1.39154],
  // «Vuelta por los caminos verdes» se queda sin punto a propósito: son
  // treinta y dos rutas por toda la isla, no un sitio.
];

const [, , target] = process.argv;

function env() {
  return Object.fromEntries(
    readFileSync(".env.local", "utf8")
      .split(/\r?\n/)
      .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
      .map((l) => [
        l.slice(0, l.indexOf("=")).trim(),
        l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, ""),
      ]),
  );
}

const e = env();
const db =
  target === "turso"
    ? createClient({ url: e.TURSO_DATABASE_URL, authToken: e.TURSO_AUTH_TOKEN })
    : createClient({ url: e.DATABASE_URL ?? "file:./data/rr-nexus.db" });

const [{ id: tripId }] = (
  await db.execute({ sql: "select id from trips where slug = ?", args: [SLUG] })
).rows;

// En lotes: cada sentencia contra Turso es un viaje de red.
await db.batch(
  PLACES.map(([title, lat, lon]) => ({
    sql: "update trip_items set lat = ?, lon = ? where trip_id = ? and title = ? and lat is null",
    args: [lat, lon, tripId, title],
  })),
  "write",
);

const rows = (
  await db.execute({
    sql: "select title, lat from trip_items where trip_id = ?",
    args: [tripId],
  })
).rows;

const placed = rows.filter((r) => r.lat != null);
const missing = rows.filter((r) => r.lat == null).map((r) => r.title);

console.log(
  `Formentera en ${target === "turso" ? "Turso" : "local"}: ${placed.length} de ${rows.length} en el mapa`,
);
if (missing.length) console.log(`  sin punto: ${missing.join(" · ")}`);
