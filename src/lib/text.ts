/**
 * Comparación de texto pensada para buscar en español.
 *
 * Estaba escrita tres veces —el catálogo de jugadores, el buscador de ejercicios
 * y el editor de rutinas— y con dos expresiones distintas para quitar los
 * acentos. Vive aquí una sola vez porque el fallo que evita es el mismo en los
 * cuatro sitios: escribir "decision" y no encontrar "decisión" es una búsqueda
 * rota, y en castellano pasa a la primera.
 */

/** Sin acentos, sin mayúsculas y sin espacios sobrantes. */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** Si `haystack` contiene `needle`, ignorando acentos y mayúsculas. */
export function includesLoose(haystack: string, needle: string): boolean {
  const q = normalize(needle);
  return q === "" || normalize(haystack).includes(q);
}
