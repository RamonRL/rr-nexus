/**
 * process-brand.mjs — prepara los assets de marca a partir de los originales.
 *
 *   pnpm brand
 *
 * Los originales de `images/` son renders con fondo negro sólido de 1,4–1,8 MB:
 * inservibles en web y atados al tema oscuro. Este script hace tres cosas:
 *
 *   1. Vuelve transparentes los píxeles oscuros (alpha proporcional a la
 *      luminancia por debajo de un umbral) y recorta al bounding box de lo que
 *      queda visible.
 *   2. Reduce a tamaños razonables para servir.
 *   3. Genera los iconos de la PWA y el favicon, éstos sobre fondo opaco.
 *
 * Es el mismo algoritmo que `images/process.py` en rr-academy y rr-coworker,
 * reescrito sobre sharp para no depender de Python ni de Pillow: sharp ya viene
 * en el árbol como dependencia de Next, así que el pipeline de marca se queda
 * dentro del repo y `pnpm brand` funciona en cualquier máquina tras un install.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const p = (...parts) => path.join(ROOT, ...parts);

/** Por debajo de esta luminancia (0–255) el píxel empieza a ser transparente. */
const ALPHA_THRESHOLD = 80;
/** Al recortar, se ignoran los píxeles con alpha menor o igual que esto. */
const CROP_ALPHA_FLOOR = 10;

/**
 * Fondo opaco de los iconos. Es el único sitio del proyecto donde aparece un
 * hex a mano, y es inevitable: un manifest de PWA y un PNG generado no pueden
 * leer una variable CSS. Es el render sRGB de --color-bg-token en oscuro,
 * oklch(0.135 0.022 255) — y casualmente coincide con el fondo muestreado del
 * logo original (#000308). Vive en src/lib/brand.ts para que manifest.ts y este
 * script no puedan desincronizarse; aquí se duplica el valor porque el script
 * corre en node plano, sin el alias @/ de TypeScript.
 */
const ICON_BG = { r: 0x04, g: 0x08, b: 0x11, alpha: 1 };

/**
 * Hace transparente el fondo oscuro y recorta al contenido.
 * @returns {Promise<Buffer>} PNG RGBA recortado.
 */
async function knockOutDarkBackground(inputPath) {
  const { data, info } = await sharp(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;
  if (channels !== 4) throw new Error(`Esperaba 4 canales, llegaron ${channels}`);

  // Bounding box del contenido visible, calculado a la vez que la máscara.
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Luminancia perceptual (Rec. 601), igual que el process.py original.
      const brightness = 0.299 * r + 0.587 * g + 0.114 * b;
      if (brightness <= ALPHA_THRESHOLD) {
        data[i + 3] = Math.round((255 * brightness) / ALPHA_THRESHOLD);
      }

      if (data[i + 3] > CROP_ALPHA_FLOOR) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < 0) throw new Error(`${inputPath} ha quedado completamente transparente.`);

  return sharp(data, { raw: { width, height, channels: 4 } })
    .extract({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 })
    .png()
    .toBuffer();
}

/** Icono cuadrado sobre fondo opaco. `scale` deja margen (zona segura maskable). */
async function squareIcon(sourceBuffer, size, scale = 1) {
  const inner = Math.round(size * scale);
  const art = await sharp(sourceBuffer)
    .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toBuffer();

  return sharp({
    create: { width: size, height: size, channels: 4, background: ICON_BG },
  })
    .composite([{ input: art, gravity: "center" }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function main() {
  await Promise.all([
    mkdir(p("src", "assets", "brand"), { recursive: true }),
    mkdir(p("public", "icons"), { recursive: true }),
  ]);

  const [hlogo, logo] = await Promise.all([
    knockOutDarkBackground(p("images", "hlogo.png")),
    knockOutDarkBackground(p("images", "logo.png")),
  ]);

  /** [ruta, buffer] — se escribe todo en paralelo al final. */
  const outputs = [];

  // ── Assets de la app (transparentes, importados como estáticos por next/image)
  outputs.push([
    p("src", "assets", "brand", "hlogo.png"),
    await sharp(hlogo).resize({ width: 900, withoutEnlargement: true }).png({ compressionLevel: 9 }).toBuffer(),
  ]);
  outputs.push([
    p("src", "assets", "brand", "logo.png"),
    await sharp(logo).resize({ width: 512, withoutEnlargement: true }).png({ compressionLevel: 9 }).toBuffer(),
  ]);

  // ── Favicon y icono de iOS. Opacos a propósito: el escudo de neón necesita su
  // placa oscura detrás para leerse, y iOS no respeta bien la transparencia.
  outputs.push([p("src", "app", "icon.png"), await squareIcon(logo, 256, 0.94)]);
  outputs.push([p("src", "app", "apple-icon.png"), await squareIcon(logo, 180, 0.84)]);

  // ── Iconos de la PWA. El maskable deja el 68% central para que Android pueda
  // recortarlo en círculo, squircle o lo que decida el lanzador sin comerse el logo.
  outputs.push([p("public", "icons", "icon-192.png"), await squareIcon(logo, 192, 0.92)]);
  outputs.push([p("public", "icons", "icon-512.png"), await squareIcon(logo, 512, 0.92)]);
  outputs.push([p("public", "icons", "icon-maskable-512.png"), await squareIcon(logo, 512, 0.68)]);

  await Promise.all(outputs.map(([file, buffer]) => writeFile(file, buffer)));

  for (const [file, buffer] of outputs) {
    const { width, height } = await sharp(buffer).metadata();
    const kb = (buffer.byteLength / 1024).toFixed(0);
    console.log(`  ${path.relative(ROOT, file).replace(/\\/g, "/")}  ${width}x${height}  ${kb} kB`);
  }
  console.log(`\n[OK] ${outputs.length} assets de marca generados.`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
