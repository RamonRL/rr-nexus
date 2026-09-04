import { describe, expect, it } from "vitest";
import {
  compareCodes,
  groupBySection,
  type Item,
  matchesItem,
  missingText,
  overall,
  sectionProgress,
} from "./collections";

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

describe("compareCodes", () => {
  it("ordena por número y no por texto", () => {
    // Por texto, "18B" se cuela delante del "2" y la lista de faltas deja de
    // servir para buscar en el montón.
    expect(["18B", "2", "1", "18A"].sort(compareCodes)).toEqual(["1", "2", "18A", "18B"]);
  });

  it("deja el BIS pegado a su número, no al final", () => {
    expect(["23", "13BIS", "13", "14"].sort(compareCodes)).toEqual([
      "13",
      "13BIS",
      "14",
      "23",
    ]);
  });

  it("mantiene juntas las series con prefijo", () => {
    expect(["UF10", "UF2", "K3", "K12"].sort(compareCodes)).toEqual([
      "K3",
      "K12",
      "UF2",
      "UF10",
    ]);
  });
});

describe("groupBySection", () => {
  // El caso que rompía la pantalla: los cromos que añade la segunda edición van
  // al final del catálogo, así que un equipo aparece en dos tramos separados.
  const CON_BIS: Item[] = [
    item({ id: 10, code: "13", section: "ATHLETIC CLUB DE BILBAO", position: 10 }),
    item({ id: 11, code: "14", section: "ATHLETIC CLUB DE BILBAO", position: 11 }),
    item({ id: 12, code: "1", section: "REAL BETIS", position: 12 }),
    item({
      id: 13,
      code: "13BIS",
      section: "ATHLETIC CLUB DE BILBAO",
      edition: "2a",
      position: 514,
    }),
  ];

  it("junta en un solo bloque una sección partida en dos tramos", () => {
    const groups = groupBySection(CON_BIS);
    expect(groups).toHaveLength(2);
    expect(groups.map((g) => g.section)).toEqual([
      "ATHLETIC CLUB DE BILBAO",
      "REAL BETIS",
    ]);
  });

  it("nunca devuelve dos bloques con la misma clave", () => {
    const sections = groupBySection(CON_BIS).map((g) => g.section);
    expect(new Set(sections).size).toBe(sections.length);
  });

  it("coloca el BIS junto a su número dentro del bloque", () => {
    expect(groupBySection(CON_BIS)[0].items.map((i) => i.code)).toEqual([
      "13",
      "13BIS",
      "14",
    ]);
  });

  it("filtrar no reordena el álbum", () => {
    // Solo queda un cromo del Betis, pero el Athletic sigue yendo primero.
    const shown = CON_BIS.filter((i) => i.section === "REAL BETIS");
    expect(groupBySection(shown, CON_BIS).map((g) => g.section)).toEqual(["REAL BETIS"]);
    const both = groupBySection(CON_BIS.slice(2), CON_BIS).map((g) => g.section);
    expect(both).toEqual(["ATHLETIC CLUB DE BILBAO", "REAL BETIS"]);
  });
});
