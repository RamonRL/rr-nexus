/**
 * Constantes de marca en formatos que no pueden leer variables CSS.
 *
 * Esta es la ÚNICA excepción a la regla de "solo tokens semánticos, nunca hex"
 * de rr-design. Un `manifest.webmanifest`, la meta `theme-color` y un PNG
 * generado por sharp son consumidos por el sistema operativo y por el navegador
 * antes de que exista una hoja de estilos, así que no hay alternativa.
 *
 * Cualquier otro hexadecimal en `src/` es un error.
 */

/**
 * Fondo de marca: el render sRGB de `--color-bg-token` en oscuro,
 * `oklch(0.135 0.022 255)`. Coincide casi exactamente con el negro azulado
 * muestreado del logo original (#000308), que es justo la intención.
 *
 * Si se cambia el valor de `--color-bg-token` en el skin, hay que recalcularlo
 * aquí y en `scripts/process-brand.mjs`, y volver a lanzar `pnpm brand`.
 */
export const BRAND_BG = "#040811";

/** Nombre del producto, tal cual aparece en el logo. */
export const APP_NAME = "RR Nexus";

/** El tagline literal del logo horizontal. Se usa como eyebrow de la portada. */
export const APP_TAGLINE = "Personal life operating system";

/** Descripción corta, para metadata y para el manifest. */
export const APP_DESCRIPTION =
  "Sistema operativo personal: finanzas, formación, trabajo, cuerpo, mente y vida en un solo sitio.";
