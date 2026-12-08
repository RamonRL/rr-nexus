import { createClient } from "@libsql/client";

/**
 * Da de alta el viaje a Zúrich en la lista de Viajes.
 *
 * Solo la fila del viaje: todo lo demás (sitios, itinerario, comida,
 * transporte) es una guía cerrada en `src/content/viajes/zurich.ts`, y lo que
 * se marca como hecho va a `trip_checks`. Idempotente por slug.
 *
 *   node scripts/seed-zurich.mjs         # base local
 *   node scripts/seed-zurich.mjs turso   # producción
 */

const TRIP = {
  slug: "zurich-2026",
  name: "Zúrich",
  destination: "Zúrich, Suiza",
  startDate: "2026-12-17",
  endDate: "2026-12-20",
  notes: "Cuatro personas, dos parejas. Mercadillos de Navidad, chocolate y el lago, sin coche.",
};

process.loadEnvFile(".env.local");
const turso = process.argv[2] === "turso";
const db = turso
  ? createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN })
  : createClient({ url: process.env.DATABASE_URL ?? "file:./data/rr-nexus.db" });

await db.execute({
  sql: `insert into trips (slug, name, destination, start_date, end_date, notes)
        values (?, ?, ?, ?, ?, ?)
        on conflict(slug) do update set name = excluded.name, destination = excluded.destination,
          start_date = excluded.start_date, end_date = excluded.end_date, notes = excluded.notes`,
  args: [TRIP.slug, TRIP.name, TRIP.destination, TRIP.startDate, TRIP.endDate, TRIP.notes],
});

console.log(`${TRIP.name} en ${turso ? "Turso" : "local"}: listo.`);
