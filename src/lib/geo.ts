/**
 * Geometría del mapa: proyectar, leer coordenadas de un enlace y recortar
 * contra el borde lo que cae fuera del encuadre.
 *
 * Sin reloj, sin DOM y sin base de datos. El encuadre entra por parámetro para
 * que esto no dependa del fichero generado con la costa de Formentera.
 */

export type LatLon = { lat: number; lon: number };

export type Frame = {
  north: number;
  south: number;
  west: number;
  east: number;
  /** Coseno de la latitud media: un grado de longitud mide menos que uno de latitud. */
  kx: number;
  /** Unidades de SVG por grado. */
  scale: number;
};

export type Point = { x: number; y: number };

/**
 * Equirrectangular con corrección de coseno.
 *
 * A la escala de una isla de veinte kilómetros no se distingue de una Mercator,
 * y a cambio es reversible de cabeza. La misma fórmula que usó el script que
 * horneó la costa: si las dos no coinciden, los puntos aterrizan en el mar.
 */
export function project({ lat, lon }: LatLon, frame: Frame): Point {
  return {
    x: (lon - frame.west) * frame.kx * frame.scale,
    y: (frame.north - lat) * frame.scale,
  };
}

/* ── Leer coordenadas de lo que se pegue ─────────────────────────────────── */

const isLatLon = (lat: number, lon: number) =>
  Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

const PATTERNS = [
  /@(-?\d+\.\d+),(-?\d+\.\d+)/, //            .../@38.6879,1.4324,17z
  /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, //        ...!3d38.6879!4d1.4324
  /[?&](?:q|ll|query|destination|center|daddr)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/i,
  /^\s*(-?\d+\.\d+)\s*[,;\s]\s*(-?\d+\.\d+)\s*$/, // 38.6879, 1.4324
];

/**
 * Saca la posición de un enlace de mapas o de un par escrito a mano.
 *
 * Devuelve `null` cuando no la hay, y eso incluye un caso que parece que
 * debería funcionar: **un enlace corto de Google Maps no lleva coordenadas
 * dentro**. `maps.app.goo.gl/xxxx` es un identificador; resolverlo es una
 * petición a Google que el navegador no puede hacer. Mejor decirlo que
 * inventarse un punto.
 */
export function parseLatLon(text: string | null | undefined): LatLon | null {
  if (!text) return null;

  for (const pattern of PATTERNS) {
    const match = pattern.exec(text);
    if (!match) continue;
    const lat = Number(match[1]);
    const lon = Number(match[2]);
    if (isLatLon(lat, lon)) return { lat, lon };
  }
  return null;
}

/** Un enlace acortado: parece un mapa, no trae posición. */
export function isShortMapLink(text: string | null | undefined): boolean {
  if (!text) return false;
  return /(?:maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs)/i.test(text);
}

/* ── Lo que cae fuera del encuadre ───────────────────────────────────────── */

export type Edge = { x: number; y: number; angle: number };

/**
 * Recorta un punto contra el borde del lienzo, en su dirección real.
 *
 * El vuelo sale de Barcelona y el ferry de Ibiza: son sitios de verdad, con
 * coordenadas de verdad, que quedan fuera del mapa. Dejarlos sin dibujar haría
 * que pasar el ratón por encima de esas tarjetas no encendiera nada, que se lee
 * como que está roto. Se pintan como una flecha en el borde, apuntando a donde
 * están de verdad.
 *
 * `angle` va en grados, con 0 hacia la derecha, para poder rotar la punta.
 */
export function edgeMarker(point: Point, view: { w: number; h: number }, inset = 14): Edge | null {
  const inside = point.x >= 0 && point.x <= view.w && point.y >= 0 && point.y <= view.h;
  if (inside) return null;

  const cx = view.w / 2;
  const cy = view.h / 2;
  const dx = point.x - cx;
  const dy = point.y - cy;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;

  // Cuánto hay que avanzar desde el centro para tocar cada borde: el primero
  // que se toca es el que manda.
  const halfW = cx - inset;
  const halfH = cy - inset;
  const t = Math.min(
    dx === 0 ? Infinity : Math.abs(halfW / dx),
    dy === 0 ? Infinity : Math.abs(halfH / dy),
  );

  return { x: cx + dx * t, y: cy + dy * t, angle };
}
