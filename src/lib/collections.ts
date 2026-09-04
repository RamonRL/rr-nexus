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

/**
 * Ordena dos códigos como los ordena el álbum.
 *
 * No sirve ordenar por texto —`18B` se colaría delante del `2`— ni por la
 * posición del PDF: los cromos que añade una edición nueva vienen al final del
 * fichero, así que el `13BIS` del Athletic acabaría detrás del 23 en vez de
 * pegado a su 13, que es donde va en el álbum.
 *
 * Se compara el número primero y el sufijo después, con el cromo pelado antes
 * que sus variantes: 13 · 13BIS · 18A · 18B.
 */
export function compareCodes(a: string, b: string): number {
  const parse = (code: string) => {
    const m = code.match(/([0-9]+)/);
    return {
      n: m ? Number(m[1]) : Number.POSITIVE_INFINITY,
      suffix: m ? code.slice((m.index ?? 0) + m[1].length) : code,
      prefix: m ? code.slice(0, m.index ?? 0) : code,
    };
  };
  const x = parse(a);
  const y = parse(b);
  return (
    x.prefix.localeCompare(y.prefix) || x.n - y.n || x.suffix.localeCompare(y.suffix)
  );
}

export type SectionGroup = { section: string; items: Item[] };

/**
 * Los cromos agrupados por sección, en el orden del álbum.
 *
 * Agrupar por tramos consecutivos era un fallo con dientes: los cromos que
 * añade la segunda edición van al final del catálogo, así que nueve equipos
 * aparecían en **dos tramos separados** y la pantalla pintaba dos bloques con la
 * misma clave. Con claves repetidas React reutiliza los nodos equivocados al
 * filtrar, y en la rejilla salían cromos que no casaban con el filtro.
 *
 * El orden de las secciones sale de `all` y no de `shown`: filtrar no puede
 * reordenar el álbum.
 */
export function groupBySection(shown: Item[], all: Item[] = shown): SectionGroup[] {
  const order = new Map<string, number>();
  for (const item of all) {
    const seen = order.get(item.section);
    if (seen == null || item.position < seen) order.set(item.section, item.position);
  }

  const by = new Map<string, Item[]>();
  for (const item of shown) {
    const list = by.get(item.section);
    if (list) list.push(item);
    else by.set(item.section, [item]);
  }

  return [...by.entries()]
    .sort((a, b) => (order.get(a[0]) ?? 0) - (order.get(b[0]) ?? 0))
    .map(([section, items]) => ({
      section,
      items: [...items].sort((x, y) => compareCodes(x.code, y.code)),
    }));
}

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
      .sort((a, b) => compareCodes(a.code, b.code))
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
