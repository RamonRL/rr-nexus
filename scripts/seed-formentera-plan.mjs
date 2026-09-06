import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";

/**
 * Una primera versión del planning: siete días con hora.
 *
 * Tres reglas lo ordenan todo:
 *
 * 1. **Un atardecer cada noche, y ninguno repetido.** En septiembre el sol se
 *    pone entre las 20:22 del día 9 y las 20:12 del 15, casi exactamente por el
 *    oeste, así que solo valen los sitios que miran a poniente: Cala Saona,
 *    Illetes, els estanys, Barbaria, el Mirador y Cavall d'en Borràs. Las horas
 *    están puestas para llegar media hora antes, que es cuando empieza lo bueno.
 * 2. **Un solo desplazamiento largo por día.** Se va en moto y la isla mide
 *    veinte kilómetros: cruzarla dos veces el mismo día es tirar la tarde. Cada
 *    jornada se queda en una zona y vuelve.
 * 3. **Dos cenas en casa y una sola cena cara.** Hay cocina; usarla los días de
 *    trote es lo que permite que el jueves sea Es Molí de Sal sin que la semana
 *    se dispare.
 *
 * Casi todo esto ya estaba en las ideas: **programar es ponerle la fecha**, así
 * que lo que se puede se agenda en su propia fila en vez de duplicarla. Lo que
 * no se agenda se queda en Ideas como alternativa, que es justo para lo que
 * está esa pestaña.
 *
 * Idempotente: solo agenda lo que no tiene fecha y solo inserta lo que no
 * existe. Correrlo otra vez no pisa nada que Ramon haya movido.
 *
 *   node scripts/seed-formentera-plan.mjs         # base local
 *   node scripts/seed-formentera-plan.mjs turso   # producción
 */

const SLUG = "formentera-2026";

const MIE = "2026-09-09";
const JUE = "2026-09-10";
const VIE = "2026-09-11";
const SAB = "2026-09-12";
const DOM = "2026-09-13";
const LUN = "2026-09-14";
const MAR = "2026-09-15";

/**
 * Ideas que pasan a tener día y hora.
 * título · fecha · empieza · acaba · apunte que se añade a sus notas
 */
const SCHEDULE = [
  // ── Miércoles 9 · aterrizar ─────────────────────────────────────────────
  ["Puesta de sol en Cala Saona", MIE, "19:40", null, "El sol se pone a las 20:22. Quince minutos en moto desde casa."],

  // ── Jueves 10 · el norte ────────────────────────────────────────────────
  ["Ses Salines", JUE, "09:30", "10:00", "Parada de camino a Illetes, con las lagunas a los dos lados."],
  ["Ses Illetes", JUE, "10:00", "14:00", "Se paga el acceso del camino de Trucadors por vehículo. Ir pronto: a mediodía no se aparca."],
  ["Platja de Llevant", JUE, "16:00", "17:30", "Se cruza la península andando desde Illetes en cinco minutos. Si sopla poniente, aquí se está mejor."],
  ["Es Molí de Sal", JUE, "20:00", null, "La cena cara de la semana, y con el atardecer incluido: mira al oeste desde la playa. Reservar con días."],

  // ── Viernes 11 · el capricho ────────────────────────────────────────────
  ["Barco a Espalmador", VIE, "09:30", "14:30", "Medio día con snorkel. Reservar en La Savina en cuanto lleguemos, que en septiembre aún salen llenos. Llevar agua, gorra y crema."],
  ["Illa de s'Espalmador", VIE, "11:00", null, "La parada del barco: s'Alga es de las mejores aguas de las Pitiusas."],
  ["Estany Pudent", VIE, "19:15", "19:45", "El paseo de la orilla, a la hora en que los flamencos están comiendo."],
  ["Estany des Peix", VIE, "19:50", null, "El sol se pone sobre el agua plana y las barcas. Se llega en dos minutos desde el Pudent."],

  // ── Sábado 12 · poniente y Barbaria ─────────────────────────────────────
  ["Cala Saona", SAB, "10:00", "13:00", "La única cala de arena del oeste. Por la mañana da el sol y por la tarde sombra en el acantilado."],
  ["Sant Francesc Xavier", SAB, "13:30", "15:30", "Comer sin ceremonia y dar la vuelta al pueblo: la iglesia fortificada y el mercadillo de la plaza."],
  ["Faro des Cap de Barbaria", SAB, "18:30", null, "Los últimos siete kilómetros son una recta entre campos de piedra sin una sola sombra."],
  ["Cova Foradada", SAB, "19:00", null, "A cinco minutos andando del faro, hacia el este por el borde del acantilado. Hay que asomarse para verla."],
  ["Torre des Garroveret", SAB, "19:30", null, "La torre de piratas, al lado del faro."],
  ["Atardecer en Cap de Barbaria", SAB, "19:50", null, "El grande de la semana: el sol cae al mar desde el acantilado. Volver de noche son 25 minutos de moto por una carretera sin luces: chaqueta."],
  ["Can Forn", SAB, "21:30", null, "Casa de comidas de Sant Ferran, de precio de pueblo, después de un día largo."],
  ["Fonda Pepe", SAB, "23:00", null, "Una hierbas en la barra donde paraban los hippies, a dos calles de Can Forn."],

  // ── Domingo 13 · La Mola ────────────────────────────────────────────────
  ["Camí de sa Pujada", DOM, "09:30", "11:00", "Se sube por el camino empedrado y se vuelve a bajar: hora y cuarto. A esta hora aún no aprieta."],
  ["Snorkel sobre la posidonia", DOM, "11:15", "12:30", "En ses Platgetes, al lado del puerto de pescadores de Es Caló. Agua transparente y poca profundidad."],
  ["Ses Platgetes", DOM, "11:15", "12:30", "Tres calas pequeñas y resguardadas junto a Es Caló de Sant Agustí."],
  ["Es Caló des Mort", DOM, "12:45", "13:30", "Parada corta: la bajada es empinada y hay poca sombra, pero es la foto de la isla."],
  ["Pequeña Isla", DOM, "13:45", null, "Casero y sin postureo, en el pueblo de La Mola, justo antes del mercadillo."],
  ["Molí Vell de la Mola", DOM, "15:30", null, "El molino restaurado, a dos minutos de la plaza del mercadillo."],
  ["Mercadillo de La Mola", DOM, "16:00", "18:45", "Miércoles y domingos de mayo a octubre, de cuatro a nueve. Hoy toca."],
  ["Faro de la Mola", DOM, "19:00", "19:40", "Cien metros de acantilado y el monumento a Julio Verne. Mira al este, así que aquí no hay puesta de sol: es la parada antes."],
  ["El Mirador", DOM, "20:00", null, "Colgado sobre el istmo, con las dos costas a la vez y el sol poniéndose enfrente. Cenar aquí es el plan de la noche."],

  // ── Lunes 14 · Migjorn y despedida ──────────────────────────────────────
  ["Platja de Migjorn", LUN, "10:00", "13:30", "Cinco kilómetros de arena: se puede ir andando desde casa y caminar hacia Es Còdol Foradat."],
  ["Piratabus", LUN, "14:00", null, "Tablas, mojitos y bocadillos en la propia playa. No cogen reservas y no hace falta."],
  ["Cala en Baster", LUN, "17:00", "18:45", "Rocas y cuevas excavadas en la pared. Se baja por unas escaleras y se nada desde las piedras: aletas y gafas."],
  ["Caminito", LUN, "21:15", null, "Parrilla argentina en Es Pujols, a diez minutos del atardecer. La cena de despedida."],
];

/**
 * Lo que no estaba y hace falta para que el día se sostenga.
 * kind · título · zona · notas · fecha · empieza · acaba · lat · lon
 */
const PLANNED = [
  ["plan", "Compra en el súper de Sant Francesc", "Sant Francesc", "Desayunos, agua, fruta y lo de las dos cenas en casa. En Sant Francesc están los dos supermercados grandes de la isla; en Es Ca Marí solo hay tienda pequeña.", MIE, "14:30", "15:30", 38.7054, 1.42844],
  ["playa", "Primer baño en Migjorn", "Es Ca Marí", "A pie desde el alojamiento. Cinco kilómetros de playa abierta empiezan en la puerta.", MIE, "16:00", "18:30", 38.68877, 1.4647],
  ["nota", "Cena en casa", "Es Ca Marí", "Primer día: llegada, moto y playa. La cocina existe para noches como esta.", MIE, "21:30", null, 38.68877, 1.4647],
  ["restaurante", "Kiosko Tiburón", "Ses Illetes", "Chiringuito de arena en Illetes, sin reserva y sin la cuenta de Juan y Andrea. Bocadillos, ensaladas y pescado sencillo.", JUE, "14:00", null, 38.74151, 1.43077],
  ["sitio", "Punta des Trucadors", "Norte", "El final de la lengua de arena, mirando a s'Espalmador. Media hora andando desde Illetes por la orilla.", JUE, "17:30", "18:30", 38.765, 1.4352],
  ["restaurante", "Can Carlitos", "La Savina", "Comida tardía al bajar del barco, en el puerto mismo. Precio medio y terraza sobre el agua.", VIE, "15:00", null, 38.73304, 1.41415],
  ["nota", "Descanso en casa", "Es Ca Marí", "Cinco horas de barco y sol se pagan. Siesta antes de los estanys.", VIE, "16:30", "19:00", 38.68877, 1.4647],
  ["nota", "Cena en casa", "Es Ca Marí", "La segunda de la semana, después del día del barco.", VIE, "21:30", null, 38.68877, 1.4647],
  ["plan", "Atardecer en Cavall d'en Borràs", "Norte · Ses Salines", "El último. Es la playa del lado oeste del istmo: el sol cae al mar con Ibiza al fondo, y a diez minutos está la cena en Es Pujols.", LUN, "19:30", null, 38.74057, 1.4293],
  ["playa", "Último baño en Migjorn", "Es Ca Marí", "A pie, antes de cerrar las maletas. El check-out es a las 11:00.", MAR, "09:00", "10:15", 38.68877, 1.4647],
  ["transporte", "Repostar en Sant Francesc", "Sant Francesc", "La moto se devuelve con el depósito lleno y en Migjorn no hay gasolinera: las dos de la isla están en Sant Francesc y La Savina. Veinte minutos ida y vuelta.", MAR, "12:15", "12:45", 38.7054, 1.42844],
];

/**
 * Alternativas nuevas, sin fecha. La pestaña de Ideas es la lista de recambio:
 * si un día no apetece lo que toca, se coge de aquí.
 */
const IDEAS = [
  ["playa", "Es Arenals", "Migjorn este", "El otro extremo de Migjorn, con más chiringuito y menos caminata. Alternativa si Es Ca Marí se llena.", 38.6745, 1.4979],
  ["plan", "Alquilar un barco sin licencia", "La Savina", "El capricho grande: medio día de barca propia para entrar en las calas donde no llega nadie. Sale a cuenta entre varios y no hace falta título.", 38.7317, 1.41695],
  ["plan", "Amanecer en el Faro de la Mola", "La Mola", "El faro mira al este: es el único sitio de la isla donde el sol sale del mar. Sobre las 07:45, y se vuelve a dormir.", 38.66333, 1.58376],
  ["plan", "Bautizo de buceo", "La Savina · Es Pujols", "Los centros de buceo salen a los pecios y a la pradera de posidonia. Media mañana.", 38.7317, 1.41695],
  ["plan", "Mercadillo artesanal de Sant Francesc", "Sant Francesc", "En la plaza de la iglesia, casi todos los días en temporada. Más pequeño que el de La Mola y mucho más cerca.", 38.7054, 1.42844],
  ["restaurante", "Can Blaiet", "El Pilar de la Mola", "Cocina de casa en La Mola, de las baratas. Alternativa a Pequeña Isla el día del mercadillo.", 38.67005, 1.55394],
  ["restaurante", "Beach Club 10.7", "Migjorn", "El chiringuito del kilómetro 10,7 de Migjorn. Precio medio con los pies en la arena.", 38.67083, 1.50264],
  ["restaurante", "Bellavista", "La Savina", "En el puerto, viendo entrar los ferris. Sencillo y de precio normal.", 38.73272, 1.41564],
  ["nota", "Con qué viento, a qué playa", "Toda la isla", "Formentera es plana y no protege de nada: la playa buena la decide el viento. Con levante, al oeste — Cala Saona, Cavall d'en Borràs, el lado de Illetes. Con poniente, al este — Llevant, Migjorn, Es Caló. Si sopla fuerte de sur, Migjorn se pone imposible y toca norte.", null, null],
  ["nota", "La moto", "Toda la isla", "Casco siempre y chaqueta para las vueltas de noche: en septiembre, a las once, se pasa frío. Gasolineras solo en Sant Francesc y La Savina. Los caminos de arena hacia las calas del norte se hacen despacio.", null, null],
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

const rowsNow = (
  await db.execute({
    sql: "select title, date, notes from trip_items where trip_id = ?",
    args: [tripId],
  })
).rows;

const existing = new Map(rowsNow.map((r) => [r.title, r]));
// Hay dos «Cena en casa», miércoles y viernes: la clave de verdad es el par
// título+día, y con un Map por título la segunda se duplicaría en cada pasada.
const byTitleAndDay = new Set(rowsNow.map((r) => `${r.title}|${r.date}`));

/* ── Agendar lo que ya existe ────────────────────────────────────────────── */

const writes = [];
const noEstaban = [];

for (const [title, date, startsAt, endsAt, note] of SCHEDULE) {
  const row = existing.get(title);
  if (!row) {
    noEstaban.push(title);
    continue;
  }
  if (row.date != null) continue; // ya programado a mano: no se toca

  // El apunte de logística se suma a la descripción, no la sustituye.
  const notes = note && !String(row.notes ?? "").includes(note)
    ? `${row.notes ? `${row.notes} ` : ""}${note}`
    : row.notes;

  writes.push({
    sql: "update trip_items set date = ?, starts_at = ?, ends_at = ?, notes = ? where trip_id = ? and title = ? and date is null",
    args: [date, startsAt, endsAt, notes, tripId, title],
  });
}

/* ── Insertar lo que falta ───────────────────────────────────────────────── */

let position = rowsNow.length;

for (const [kind, title, area, notes, date, startsAt, endsAt, lat, lon] of PLANNED) {
  if (byTitleAndDay.has(`${title}|${date}`)) continue;
  writes.push({
    sql: `insert into trip_items (trip_id, kind, title, area, notes, date, starts_at, ends_at, lat, lon, position)
          values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [tripId, kind, title, area, notes, date, startsAt, endsAt, lat, lon, position],
  });
  position += 1;
}

for (const [kind, title, area, notes, lat, lon] of IDEAS) {
  if (existing.has(title)) continue;
  writes.push({
    sql: `insert into trip_items (trip_id, kind, title, area, notes, lat, lon, position)
          values (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [tripId, kind, title, area, notes, lat, lon, position],
  });
  position += 1;
}

// En lotes: cada sentencia contra Turso es un viaje de red.
for (let i = 0; i < writes.length; i += 50) {
  await db.batch(writes.slice(i, i + 50), "write");
}

const rows = (
  await db.execute({
    sql: "select date from trip_items where trip_id = ?",
    args: [tripId],
  })
).rows;

console.log(
  `Formentera en ${target === "turso" ? "Turso" : "local"}: ${writes.length} cambios · ` +
    `${rows.filter((r) => r.date != null).length} en el itinerario · ` +
    `${rows.filter((r) => r.date == null).length} ideas de recambio`,
);
if (noEstaban.length) console.log(`  no encontradas: ${noEstaban.join(" · ")}`);
