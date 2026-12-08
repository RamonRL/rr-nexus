/**
 * build-trip-icons.mjs — los iconos y la vista previa de la guía compartida de
 * Zúrich, a partir de `images/logo_zurich.png`.
 *
 *   node scripts/build-trip-icons.mjs
 *
 * El original es un render de 1254 px y casi 2 MB: un marco redondeado sobre
 * fondo negro. De ahí salen:
 *
 *   - La vista previa de WhatsApp (Open Graph): el logo entero, con su fondo
 *     negro, en JPEG de 600 px. WhatsApp no enseña imágenes pesadas, y 600 px
 *     sobran para la miniatura.
 *   - Los iconos de pantalla de inicio: recortados al marco, para que el
 *     sistema ponga su propia máscara y no quede una orla negra alrededor.
 *
 * Los de Open Graph y Apple van en app/compartir/ (convención de ficheros de
 * Next, que manda sobre los iconos de RR Nexus de la raíz); los del manifest,
 * en `public/`, porque el manifest los pide por URL fija.
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const p = (...parts) => path.join(ROOT, ...parts);
const SRC = p("images/logo_zurich.png");
// En la carpeta estática y no en [slug]/[token]: con segmentos dinámicos, el
// build de Vercel no encuentra la ruta de origen de estos ficheros y falla.
const ROUTE = p("src/app/compartir");
const PUBLIC = p("public/viajes/zurich");

/** Por encima de esta luminancia el píxel ya es marco, no fondo. */
const LUMA = 40;
/** Cuánto se mete el recorte hacia dentro del marco, para que no asome negro. */
const INSET = 0.035;

/** El cuadro que ocupa el marco: el bounding box de lo que no es fondo negro. */
async function frameBox() {
  const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let minX = info.width, minY = info.height, maxX = -1, maxY = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * info.channels;
      const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      if (luma > LUMA) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  // Cuadrado, centrado en el marco y metido hacia dentro.
  const size = Math.min(maxX - minX, maxY - minY);
  const inset = Math.round(size * INSET);
  const side = size - inset * 2;
  const left = Math.round((minX + maxX - side) / 2);
  const top = Math.round((minY + maxY - side) / 2);
  return { left, top, width: side, height: side };
}

await mkdir(PUBLIC, { recursive: true });
const box = await frameBox();
console.log("marco:", box);

const icon = (size) => sharp(SRC).extract(box).resize(size, size, { kernel: "lanczos3" }).png({ compressionLevel: 9 });

await sharp(SRC).resize(600, 600).jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(ROUTE, "opengraph-image.jpg"));
await icon(180).toFile(path.join(ROUTE, "apple-icon.png"));
await icon(192).toFile(path.join(ROUTE, "icon.png"));
await icon(192).toFile(path.join(PUBLIC, "icon-192.png"));
await icon(512).toFile(path.join(PUBLIC, "icon-512.png"));

console.log("listo: vista previa, apple-icon, icon y los dos del manifest.");
