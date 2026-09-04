/**
 * El tono de cada edición.
 *
 * Un álbum no sale de una vez: la base trae la mayoría de los cromos y cada
 * edición posterior intercala los suyos. Saber de un vistazo cuáles son nuevos
 * importa —son los que aún no has tenido tiempo de buscar— y por eso el color
 * aquí es información, no adorno.
 *
 * La base se queda **sin tinte**: es el noventa y cinco por ciento de los
 * cromos, y teñirla convertiría el fondo entero de la pantalla en un color.
 * Las demás llevan un tinte muy bajo, del ocho por ciento, más un raíl de dos
 * píxeles que sobrevive cuando la celda se pinta de acento al marcarla.
 *
 * El azur del acento no aparece en esta lista a propósito: está reservado a
 * «este cromo ya lo tienes», y gastarlo en una edición dejaría la pantalla
 * diciendo dos cosas con el mismo color.
 */
export type EditionStyle = {
  label: string;
  /** Fondo de la celda cuando el cromo aún no está pegado. */
  cell: string;
  /** Raíl lateral, siempre visible. */
  rail: string;
  /** Cuadradito de la leyenda. */
  swatch: string;
};

const TINTS: EditionStyle[] = [
  { label: "2ª edición", cell: "bg-highlight/8", rail: "bg-highlight/60", swatch: "bg-highlight" },
  { label: "3ª edición", cell: "bg-accent-2/8", rail: "bg-accent-2/60", swatch: "bg-accent-2" },
  { label: "4ª edición", cell: "bg-success/8", rail: "bg-success/60", swatch: "bg-success" },
];

const BASE: EditionStyle = {
  label: "Edición base",
  cell: "bg-surface",
  rail: "bg-transparent",
  swatch: "bg-border",
};

/**
 * Las ediciones se numeran `2a`, `3a`… y reciben su tinte por ese número, no
 * por el orden en que lleguen: si un día se siembra la cuarta antes que la
 * tercera, cada una conserva el suyo.
 */
export function editionStyle(edition: string): EditionStyle {
  if (edition === "base") return BASE;
  const n = Number(edition.match(/^([0-9]+)/)?.[1] ?? 0);
  return TINTS[n - 2] ?? TINTS[TINTS.length - 1];
}

/** Las ediciones presentes, con su tinte, para la leyenda. */
export function editionLegend(editions: string[]): (EditionStyle & { edition: string })[] {
  return editions.map((edition) => ({ edition, ...editionStyle(edition) }));
}
