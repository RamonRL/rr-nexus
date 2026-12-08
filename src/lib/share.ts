import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Si la clave de un enlace compartido es la buena.
 *
 * Se comparan los hashes y no las cadenas: `timingSafeEqual` exige la misma
 * longitud, y comparar a pelo dejaría adivinar la clave carácter a carácter por
 * lo que tarda la respuesta. Sin clave configurada (o con una ridículamente
 * corta) no se comparte nada: el enlace es lo único que protege la página.
 */
export function isShareToken(given: string, expected: string | undefined): boolean {
  if (!expected || expected.length < 16) return false;
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(given), hash(expected));
}
