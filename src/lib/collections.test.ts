import { describe, expect, it } from "vitest";
import { type Item, matchesItem, missingText, overall, sectionProgress } from "./collections";

function item(partial: Partial<Item> & { id: number; code: string }): Item {
  return {
    section: "DEPORTIVO ALAVÉS",
    sectionKind: "equipo",
    name: "Un jugador",
    role: null,
    edition: "base",
    position: partial.id,
    ...partial,
  } as Item;
}

// Un álbum de juguete con el orden del PDF: el 18B va detrás del 18A y ambos
// detrás del 2, que es justo lo que rompe si se ordena por texto.
const ITEMS: Item[] = [
  item({ id: 1, code: "1", name: "Escudo", position: 0 }),
  item({ id: 2, code: "2", name: "Sivera", position: 1 }),
  item({ id: 3, code: "18A", name: "Abde", position: 2 }),
  item({ id: 4, code: "18B", name: "Mañas", position: 3 }),
  item({ id: 5, code: "1", section: "REAL BETIS", name: "Escudo", position: 4 }),
  item({ id: 6, code: "2", section: "REAL BETIS", name: "Antony", position: 5 }),
  item({
    id: 7,
    code: "ORO-1",
    section: "EXTRA STICKER ORO",
    sectionKind: "especial",
    name: "Lamine Yamal (Barcelona)",
    position: 6,
  }),
];

describe("sectionProgress", () => {
  it("cuenta lo pegado y lo que falta por sección", () => {
    const p = sectionProgress(ITEMS, new Set([1, 2]));
    expect(p[0]).toMatchObject({
      section: "DEPORTIVO ALAVÉS",
      total: 4,
      have: 2,
      missing: 2,
      pct: 50,
      complete: false,
    });
  });

  it("marca completa la sección sin huecos", () => {
    const p = sectionProgress(ITEMS, new Set([5, 6]));
    expect(p.find((s) => s.section === "REAL BETIS")).toMatchObject({
      complete: true,
      pct: 100,
    });
  });

  it("respeta el orden del álbum, no el alfabético", () => {
    // Alfabéticamente el Betis iría antes que el Alavés y la sección especial en
    // medio; el álbum manda.
    expect(sectionProgress(ITEMS, new Set()).map((s) => s.section)).toEqual([
      "DEPORTIVO ALAVÉS",
      "REAL BETIS",
      "EXTRA STICKER ORO",
    ]);
  });

  it("no redondea a cien lo que aún tiene un hueco", () => {
    const many = Array.from({ length: 200 }, (_, i) =>
      item({ id: i + 100, code: String(i + 1), position: i }),
    );
    const owned = new Set(many.slice(0, 199).map((i) => i.id));
    expect(sectionProgress(many, owned)[0].pct).toBe(99);
  });

  it("una sección vacía no divide por cero", () => {
    expect(sectionProgress([], new Set())).toEqual([]);
  });
});

describe("overall", () => {
  it("resume el álbum entero y cuenta secciones completas", () => {
    expect(overall(ITEMS, new Set([5, 6, 7]))).toEqual({
      total: 7,
      have: 3,
      missing: 4,
      pct: 42,
      sectionsComplete: 2,
      sectionsTotal: 3,
    });
  });
});

describe("missingText", () => {
  it("agrupa por sección y ordena por el álbum", () => {
    // Con orden alfabético saldría "1, 18A, 18B, 2" y la lista no serviría para
    // buscar en el montón.
    expect(missingText(ITEMS, new Set([1, 5, 6, 7]))).toBe(
      "DEPORTIVO ALAVÉS: 2, 18A, 18B",
    );
  });

  it("calla las secciones completas", () => {
    const text = missingText(ITEMS, new Set([5, 6]));
    expect(text).not.toContain("REAL BETIS");
    expect(text).toContain("DEPORTIVO ALAVÉS");
  });

  it("con el álbum lleno no dice nada", () => {
    expect(missingText(ITEMS, new Set(ITEMS.map((i) => i.id)))).toBe("");
  });
});

describe("matchesItem", () => {
  const cromo = ITEMS[6];

  it("encuentra por nombre sin acentos", () => {
    expect(matchesItem(ITEMS[3], "manas")).toBe(true);
  });

  it("encuentra por código exacto y no por parecido", () => {
    expect(matchesItem(ITEMS[1], "2")).toBe(true);
    // El "2" no debe sacar el 18A solo porque contenga un dos en el texto.
    expect(matchesItem(ITEMS[2], "2")).toBe(false);
  });

  it("también busca por sección", () => {
    expect(matchesItem(cromo, "oro")).toBe(true);
  });

  it("una búsqueda vacía no filtra", () => {
    expect(matchesItem(cromo, "  ")).toBe(true);
  });

  it("un cromo sin nombre no rompe la búsqueda", () => {
    expect(matchesItem(item({ id: 9, code: "4", name: null }), "sivera")).toBe(false);
  });
});
