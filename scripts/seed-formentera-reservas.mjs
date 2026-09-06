import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";

/**
 * Lo confirmado del viaje a Formentera: vuelos, alojamiento, moto y los dos
 * traslados que nadie tiene reservados pero hay que hacer sí o sí.
 *
 * Los ferries son **billetes abiertos** de Trasmapi y Baleària, así que las
 * horas de aquí no son un billete: son el objetivo. Están puestas hacia atrás
 * desde la cita que no se puede mover —la moto, a las 13:00 en el alojamiento—
 * y hacia delante desde la que tampoco —el vuelo de vuelta, a las 18:00.
 *
 * Idempotente por `(viaje, título)`, igual que la siembra de ideas: correrlo dos
 * veces no duplica ni pisa lo que ya esté marcado.
 *
 *   node scripts/seed-formentera-reservas.mjs         # base local
 *   node scripts/seed-formentera-reservas.mjs turso   # producción
 */

const SLUG = "formentera-2026";
const START = "2026-09-09";
const END = "2026-09-15";

/** kind · título · zona · notas · día · empieza · acaba · reservado · localizador · precio */
const ITEMS = [
  // ── Ida, miércoles 9 ────────────────────────────────────────────────────
  ["transporte", "Vuelo Barcelona → Ibiza", "BCN → IBZ", "Estar en el aeropuerto sobre las 07:20. Los 26,40 € del impuesto de estancia hay que pagarlos en metálico al llegar: llevarlos ya contados desde casa.", START, "08:50", "09:55", 1, null, null],
  ["transporte", "Aeropuerto de Ibiza → Estació Marítima", "Ibiza", "Taxi: 15-20 min y unos 20-25 €. Alternativa, el bus L10 (aeropuerto ↔ puerto, cada 20-30 min, 3,60 €, 30-40 min). Con maletas y la moto esperando a las 13:00, el taxi es lo que compra el margen. Los ferries a Formentera salen de la Estació Marítima de Formentera, al final del muelle de la avinguda de Santa Eulària.", START, "10:30", "10:50", 0, null, null],
  ["transporte", "Ferry Ibiza → La Savina", "Estació Marítima", "Billete abierto: no hay hora que perder, se coge el primero que salga. Trasmapi y Baleària despachan en la misma estación y entre las dos hay salida cada 30 min; la travesía son 25-35 min. Objetivo el de las 11:00; el de las 11:30 todavía llega de sobra.", START, "11:00", "11:35", 1, "Billete abierto", null],
  ["transporte", "La Savina → Es Ca Marí", "Formentera", "Taxi desde la parada de la salida del puerto: 12-15 min, unos 25 €. Alternativa, el bus L2 hacia El Pilar, que para en Ca Marí (Hotel Formentera Playa): pasa cada 45-60 min y tarda unos 25 min.", START, "12:00", "12:20", 0, null, null],
  ["transporte", "Recogida de la moto", "Estudios Lesley", "En el alojamiento. Se devuelve el día 15 a las 13:00 y con el depósito lleno.", START, "13:00", null, 1, null, null],
  ["alojamiento", "Check-in Estudios Lesley – Es Pi", "Av. del Ca Marí, 2971 · 07860", "26,40 € en metálico del impuesto de estancia de Baleares y 200 € en tarjeta como fianza.", START, "13:30", null, 1, null, 26.4],

  // ── Vuelta, martes 15 ───────────────────────────────────────────────────
  ["alojamiento", "Check-out", "Estudios Lesley", "Llaves en la oficina antes de las 11:30. Pero la moto no se devuelve hasta las 13:00: preguntar al hacer el check-in si guardan las maletas ese rato, o intentar adelantar la entrega de la moto a las 11:00.", END, "11:00", "11:30", 1, null, null],
  ["transporte", "Devolver la moto", "Estudios Lesley", "Con el depósito lleno. Repostar antes: las gasolineras están en Sant Francesc y en La Savina, en Migjorn no hay.", END, "13:00", null, 1, null, null],
  ["transporte", "Es Ca Marí → La Savina", "Formentera", "Taxi, 12-15 min. Pedirlo con antelación: en temporada no siempre hay uno libre al momento.", END, "13:15", "13:35", 0, null, null],
  ["transporte", "Ferry La Savina → Ibiza", "La Savina", "Billete abierto otra vez. Coger uno a las 14:00-14:30 como muy tarde: con el vuelo a las 18:00 hay que estar en el aeropuerto sobre las 16:00, y entre la travesía y el taxi se va una hora larga.", END, "14:00", "14:35", 1, "Billete abierto", null],
  ["transporte", "Puerto de Ibiza → aeropuerto", "Ibiza", "Taxi, 15-20 min.", END, "15:00", "15:20", 0, null, null],
  ["transporte", "Vuelo Ibiza → Barcelona", "IBZ → BCN", null, END, "18:00", "19:00", 1, null, null],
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
  sql: "update trips set start_date = ?, end_date = ? where slug = ?",
  args: [START, END, SLUG],
});

const [{ id: tripId }] = (
  await db.execute({ sql: "select id from trips where slug = ?", args: [SLUG] })
).rows;

const existing = new Set(
  (await db.execute({ sql: "select title from trip_items where trip_id = ?", args: [tripId] })).rows.map(
    (r) => r.title,
  ),
);

// Las reservas van primero en el orden: dentro de un día, lo que no tiene hora
// se pinta detrás, y esto es justo lo que la tiene.
let position = -ITEMS.length;
let nuevos = 0;

for (const [kind, title, area, notes, date, startsAt, endsAt, booked, reference, price] of ITEMS) {
  if (existing.has(title)) continue;
  await db.execute({
    sql: `insert into trip_items
            (trip_id, kind, title, area, notes, date, starts_at, ends_at, booked, reference, price, position)
          values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [tripId, kind, title, area, notes, date, startsAt, endsAt, booked, reference, price, position],
  });
  position += 1;
  nuevos += 1;
}

const [{ n }] = (
  await db.execute({
    sql: "select count(*) n from trip_items where trip_id = ? and date is not null",
    args: [tripId],
  })
).rows;

console.log(
  `Formentera en ${target === "turso" ? "Turso" : "local"}: ${nuevos} reservas nuevas · ${n} cosas con fecha`,
);
