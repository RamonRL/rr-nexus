import { describe, expect, it } from "vitest";
import { BOOKINGS, DAYS, MARKETS, PACKING, PLACES } from "./zurich";

/**
 * Un sitio mal referenciado o mal situado se pinta igual de bien que uno
 * correcto: aquí se caza antes de que alguien lo busque en la calle.
 */

const ids = new Set(PLACES.map((p) => p.id));
const allBlocks = DAYS.flatMap((d) => [...d.blocks, ...(d.alt?.blocks ?? [])]);

describe("contenido de Zúrich", () => {
  it("no repite ids de sitio ni de casilla", () => {
    expect(ids.size).toBe(PLACES.length);
    const checks = [...BOOKINGS.map((b) => b.id), ...PACKING.map((p) => p.id)];
    expect(new Set(checks).size).toBe(checks.length);
  });

  it("todo lo que nombra el itinerario existe", () => {
    const missing = allBlocks
      .flatMap((b) => [b.place, ...(b.options ?? [])])
      .filter((id): id is string => id != null && !ids.has(id));
    expect(missing).toEqual([]);
    expect(MARKETS.filter((id) => !ids.has(id))).toEqual([]);
  });

  it("las opciones de comida apuntan a sitios donde se come", () => {
    const wrong = allBlocks
      .flatMap((b) => b.options ?? [])
      .map((id) => PLACES.find((p) => p.id === id)!)
      .filter((p) => !p.food && p.cat !== "mercadillo");
    expect(wrong.map((p) => p.id)).toEqual([]);
  });

  it("ninguna opción del domingo está cerrada el domingo", () => {
    const sunday = DAYS.find((d) => d.key === "dom")!;
    const closed = sunday.blocks
      .flatMap((b) => b.options ?? [])
      .map((id) => PLACES.find((p) => p.id === id)!)
      .filter((p) => p.food && !p.food.sunday);
    expect(closed.map((p) => p.id)).toEqual([]);
  });

  it("todo cae en el norte de Suiza", () => {
    const out = PLACES.filter((p) => p.lat < 47.0 || p.lat > 47.7 || p.lon < 8.2 || p.lon > 8.9);
    expect(out.map((p) => p.id)).toEqual([]);
  });

  it("lo que es de la ciudad cae en la ciudad", () => {
    const city = PLACES.filter((p) => p.cat !== "excursion" && p.id !== "lindt" && p.id !== "felsenegg");
    const out = city.filter((p) => p.lat < 47.33 || p.lat > 47.46 || p.lon < 8.47 || p.lon > 8.6);
    expect(out.map((p) => p.id)).toEqual([]);
  });

  it("los bloques de cada día van en orden de hora", () => {
    for (const day of DAYS) {
      for (const blocks of [day.blocks, day.alt?.blocks ?? []]) {
        const times = blocks.map((b) => b.at);
        expect(times).toEqual([...times].sort());
      }
    }
  });
});
