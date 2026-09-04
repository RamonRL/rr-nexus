import { includesLoose, normalize } from "./text";

/**
 * Lógica pura de Colecciones.
 *
 * Lo de siempre en este repo: nada de red, nada de base de datos y el reloj
 * fuera. Aquí solo vive lo que no es una resta obvia — el progreso por sección y
 * la lista de faltas, que es la que se copia al portapapeles y la que de verdad
 * justifica llevar la cuenta.
 */

export type Item = {
  id: number;
  code: string;
  section: string;
  sectionKind: "equipo" | "especial";
  name: string | null;
  role: string | null;
  edition: string;
  position: number;
};

export type SectionProgress = {
  section: string;
  sectionKind: "equipo" | "especial";
  total: number;
  have: number;
  missing: number;
  pct: number;
  complete: boolean;
};

/**
 * El progreso de cada sección, en el orden del álbum.
 *
 * El orden sale de la posición del primer cromo y no del nombre: el álbum va por
 * equipos y luego por secciones especiales, y ordenar alfabéticamente pondría el
 * Athletic antes que el Alavés y las secciones especiales por en medio.
 */
export function sectionProgress(items: Item[], owned: Set<number>): SectionProgress[] {
  const by = new Map<string, { items: Item[]; first: number }>();
  for (const item of items) {
    const entry = by.get(item.section);
    if (entry) {
      entry.items.push(item);
      entry.first = Math.min(entry.first, item.position);
    } else {
      by.set(item.section, { items: [item], first: item.position });
    }
  }

  return [...by.entries()]
    .sort((a, b) => a[1].first - b[1].first)
    .map(([section, { items: list }]) => {
      const have = list.filter((i) => owned.has(i.id)).length;
      return {
        section,
        sectionKind: list[0].sectionKind,
        total: list.length,
        have,
        missing: list.length - have,
        // Redondeado hacia abajo salvo cuando está completa: un 99 % que en
        // realidad es «te falta uno» es más útil que un 100 % mentiroso.
        pct: list.length === 0 ? 0 : Math.floor((have / list.length) * 100),
        complete: have === list.length,
      };
    });
}

export type Overall = {
  total: number;
  have: number;
  missing: number;
  pct: number;
  sectionsComplete: number;
  sectionsTotal: number;
};

export function overall(items: Item[], owned: Set<number>): Overall {
  const sections = sectionProgress(items, owned);
  const have = items.filter((i) => owned.has(i.id)).length;
  return {
    total: items.length,
    have,
    missing: items.length - have,
    pct: items.length === 0 ? 0 : Math.floor((have / items.length) * 100),
    sectionsComplete: sections.filter((s) => s.complete).length,
    sectionsTotal: sections.length,
  };
}

/**
 * La lista de lo que falta, lista para pegar en un chat.
 *
 * Es la salida que hace útil la checklist: lo que se manda a un amigo o se lleva
 * al quiosco. Los códigos van en el orden del álbum y **no alfabético**, que es
 * donde está el error fácil: ordenando por texto, `18B` se cuela delante de `2`
 * y la lista deja de servir para buscar en el montón.
 */
export function missingText(items: Item[], owned: Set<number>): string {
  const lines: string[] = [];
  for (const s of sectionProgress(items, owned)) {
    if (s.missing === 0) continue;
    const codes = items
      .filter((i) => i.section === s.section && !owned.has(i.id))
      .sort((a, b) => a.position - b.position)
      .map((i) => i.code);
    lines.push(`${s.section}: ${codes.join(", ")}`);
  }
  return lines.join("\n");
}

/** Si el cromo casa con lo tecleado: por código exacto o por nombre. */
export function matchesItem(item: Item, query: string): boolean {
  const q = normalize(query);
  if (q === "") return true;
  if (normalize(item.code) === q) return true;
  return includesLoose(item.name ?? "", query) || includesLoose(item.section, query);
}
