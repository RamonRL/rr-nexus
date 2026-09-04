import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";

/**
 * Siembra el viaje a Formentera con una primera tanda de ideas.
 *
 * Son **ideas, no planes**: van sin fecha, para que decidir el día sea una
 * decisión de Ramon y no mía. Lo que sí lleva cada una es la zona, porque en
 * Formentera la logística es el noventa por ciento del día: cruzar la isla de
 * Ses Illetes a La Mola son cuarenta minutos de moto, y agrupar por zona es lo
 * que evita hacerlo dos veces el mismo día.
 *
 * Idempotente por `(viaje, título)`: correrlo dos veces no duplica y respeta lo
 * que ya esté programado o marcado.
 *
 *   node scripts/seed-formentera.mjs         # base local
 *   node scripts/seed-formentera.mjs turso   # producción
 */

const TRIP = {
  slug: "formentera-2026",
  name: "Formentera",
  destination: "Formentera, Illes Balears",
  // Provisionales: el itinerario también pinta cualquier día que tenga algo
  // programado, así que ajustar esto luego no pierde nada.
  startDate: "2026-09-07",
  endDate: "2026-09-13",
  notes:
    "No hay aeropuerto en Formentera: se vuela a Ibiza y se cruza en ferry a La Savina (unos 30 min). En la isla, moto o coche de alquiler; los caminos verdes son para bici y a pie.",
};

/**
 * La primera tanda. Sin horarios ni precios inventados: nombre, zona y por qué
 * merece la pena. Los horarios de verdad los pone Ramon cuando reserve.
 */
const IDEAS = [
  // ── Playas ──────────────────────────────────────────────────────────────
  ["playa", "Ses Illetes", "Norte · Ses Salines", "La postal de la isla: arena blanca y agua turquesa. Va dentro del parque natural y se paga entrada por vehículo. Mejor temprano."],
  ["playa", "Platja de Llevant", "Norte · Ses Salines", "La misma península que Illetes pero por la cara este. Menos gente y con viento de poniente se está mejor aquí."],
  ["playa", "Cala Saona", "Poniente", "La única cala de arena de la costa oeste, entre acantilados rojos. Es *la* playa de atardecer."],
  ["playa", "Platja de Migjorn", "Sur", "Cinco kilómetros de playa abierta al sur. Tiene varios accesos: Es Ca Marí, Es Arenals, Es Còdol Foradat."],
  ["playa", "Es Caló des Mort", "Sur · La Mola", "Una calita diminuta bajo el acantilado, con las casetas varadero. Difícil de aparcar y con poca sombra, pero es la foto."],
  ["playa", "Cala en Baster", "Norte · Sant Ferran", "Rocosa, con cuevas excavadas en la pared. Nada de arena: se viene a bañarse desde las rocas y a bucear."],
  ["playa", "Ses Platgetes", "Es Caló de Sant Agustí", "Tres calas pequeñas y tranquilas junto al puerto de pescadores. Buen sitio para snorkel."],
  ["playa", "Platja de Tramuntana", "Norte", "El lado norte del istmo, más salvaje y ventoso. Se llega andando desde Es Pujols."],
  ["playa", "Illa de s'Espalmador", "Norte", "El islote de enfrente de Illetes. Se va en barco desde La Savina o Es Pujols; hay quien lo cruza andando con marea baja, pero es peligroso."],

  // ── Sitios ──────────────────────────────────────────────────────────────
  ["sitio", "Faro des Cap de Barbaria", "Cap de Barbaria", "El extremo sur, una carretera recta entre campos de piedra hasta el faro. El plan de atardecer de la isla."],
  ["sitio", "Cova Foradada", "Cap de Barbaria", "Una cueva con una ventana natural al mar, a pocos minutos andando del faro. Hay que saber dónde está."],
  ["sitio", "Torre des Garroveret", "Cap de Barbaria", "Torre de vigilancia del XVIII junto al faro, de la época de los piratas."],
  ["sitio", "Faro de la Mola", "La Mola", "El otro extremo, sobre acantilados de cien metros. Tiene el monumento a Julio Verne."],
  ["sitio", "Molí Vell de la Mola", "La Mola", "Molino de viento del XVIII restaurado, el símbolo del pueblo."],
  ["sitio", "Sant Francesc Xavier", "Capital", "La capital: la iglesia fortificada del XVIII, las tiendas y el mercado artesanal de la plaza."],
  ["sitio", "Sant Ferran de ses Roques", "Centro", "El pueblo hippie de los sesenta. Aquí está la Fonda Pepe, donde paraban Dylan y compañía."],
  ["sitio", "Estany Pudent", "La Savina", "La laguna salada junto al puerto. Al atardecer se ven flamencos desde el camino que la rodea."],
  ["sitio", "Estany des Peix", "La Savina", "Laguna poco profunda con entrada de mar. Buen sitio para paddle surf al amanecer."],
  ["sitio", "Camí de sa Pujada", "Es Caló · La Mola", "El camino empedrado que subía a La Mola antes de la carretera. Media hora de subida y las mejores vistas de la isla."],
  ["sitio", "Ses Salines", "Norte", "Las salinas viejas entre las dos lagunas, hoy parque natural. Sitio de aves."],

  // ── Restaurantes ────────────────────────────────────────────────────────
  ["restaurante", "Juan y Andrea", "Ses Illetes", "El clásico con los pies en la arena de Illetes. Caro y siempre lleno: hay que reservar con antelación."],
  ["restaurante", "Es Molí de Sal", "Ses Illetes", "En un molino de sal restaurado sobre la playa. Arroces y pescado, alta gama."],
  ["restaurante", "Beso Beach", "Cavall d'en Borràs", "Cocina vasca en la playa, ambiente de mediodía largo. También hay que reservar."],
  ["restaurante", "Big Sur", "Platja de Llevant", "Chiringuito con encanto en el lado de Llevant."],
  ["restaurante", "Es Còdol Foradat", "Migjorn", "En primera línea de Migjorn, tranquilo y con buen pescado."],
  ["restaurante", "Vogamarí", "Migjorn", "Otro de Migjorn, con fama de arroces."],
  ["restaurante", "Blue Bar", "Migjorn", "Bar mítico de los setenta en mitad de Migjorn, pintado de azul. Más para copa y puesta de sol que para comer."],
  ["restaurante", "Piratabus", "Migjorn", "Chiringuito de tablas con mojitos y bocadillos. Sin reservas y sin prisa."],
  ["restaurante", "Can Carlos", "Sant Francesc", "Cocina de la isla puesta al día, en una casa payesa. De los mejores de Formentera."],
  ["restaurante", "Can Forn", "Sant Ferran", "Casa de comidas de toda la vida: guisos, pescado y precios de pueblo."],
  ["restaurante", "El Mirador", "Carretera de La Mola", "Colgado sobre el istmo, con la vista de las dos costas a la vez. Se viene por las vistas."],
  ["restaurante", "Caminito", "Es Pujols", "Parrilla argentina, el sitio de carne de la isla."],
  ["restaurante", "Pequeña Isla", "La Mola", "Casero y sin postureo, en el pueblo de La Mola. Buen sitio si subes al mercadillo."],
  ["restaurante", "Fonda Pepe", "Sant Ferran", "Más historia que cocina: la hierbas ibicencas en la barra donde empezó todo."],

  // ── Planes ──────────────────────────────────────────────────────────────
  ["plan", "Alquilar moto en La Savina", "La Savina", "Es la forma de moverse por la isla. Conviene reservarla antes: en temporada se agotan."],
  ["plan", "Mercadillo de La Mola", "La Mola", "El hippy market de toda la vida. Solo en temporada y solo algunos días de la semana: confirmar antes de subir."],
  ["plan", "Atardecer en Cap de Barbaria", "Cap de Barbaria", "Salir con tiempo: la carretera es larga y al volver se hace de noche."],
  ["plan", "Barco a Espalmador", "La Savina · Es Pujols", "Excursión de medio día al islote. Hay salidas regulares en temporada."],
  ["plan", "Snorkel sobre la posidonia", "Es Caló · Ses Platgetes", "La pradera de posidonia de Formentera es Patrimonio de la Humanidad y es lo que da ese color al agua."],
  ["plan", "Vuelta por los caminos verdes", "Toda la isla", "Treinta y dos rutas señalizadas para bici y a pie, fuera del asfalto."],
  ["plan", "Paddle surf en Estany des Peix", "La Savina", "Agua plana y poca profundidad: el sitio fácil para remar."],
  ["plan", "Puesta de sol en Cala Saona", "Poniente", "La alternativa a Barbaria si se quiere cenar cerca después."],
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

await db.execute({
  sql: `insert into trips (slug, name, destination, start_date, end_date, notes)
        values (?, ?, ?, ?, ?, ?)
        on conflict(slug) do update set name = excluded.name,
          destination = excluded.destination, notes = excluded.notes`,
  args: [TRIP.slug, TRIP.name, TRIP.destination, TRIP.startDate, TRIP.endDate, TRIP.notes],
});

const [{ id: tripId }] = (
  await db.execute({ sql: "select id from trips where slug = ?", args: [TRIP.slug] })
).rows;

// Idempotente por título: sembrar otra vez no duplica ni pisa lo ya programado.
const existing = new Set(
  (
    await db.execute({
      sql: "select title from trip_items where trip_id = ?",
      args: [tripId],
    })
  ).rows.map((r) => r.title),
);

const nuevas = IDEAS.filter(([, title]) => !existing.has(title));
let position = existing.size;

for (const [kind, title, area, notes] of nuevas) {
  await db.execute({
    sql: `insert into trip_items (trip_id, kind, title, area, notes, position)
          values (?, ?, ?, ?, ?, ?)`,
    args: [tripId, kind, title, area, notes, position],
  });
  position += 1;
}

const total = (
  await db.execute({ sql: "select count(*) n from trip_items where trip_id = ?", args: [tripId] })
).rows[0].n;

console.log(
  `${TRIP.name} en ${target === "turso" ? "Turso" : "local"}: ${nuevas.length} ideas nuevas · ${total} en total`,
);
