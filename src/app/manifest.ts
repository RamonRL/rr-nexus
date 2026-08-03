import type { MetadataRoute } from "next";
import { APP_DESCRIPTION, APP_NAME, BRAND_BG } from "@/lib/brand";

/**
 * Manifest de la PWA. Un sistema operativo personal se usa desde el móvil, así
 * que tiene que poder vivir en la pantalla de inicio como una app y no como un
 * marcador del navegador.
 *
 * Esta ruta está excluida del matcher de `proxy.ts`: el navegador pide el
 * manifest sin cookies al evaluar la instalabilidad, y si le devolviéramos un
 * redirect a /login la instalación no se ofrecería nunca. No contiene nada
 * sensible.
 *
 * No hay service worker en esta versión: para instalar no hace falta, y un SW
 * mal cacheado es una fuente de bugs difíciles. El offline se valorará cuando
 * haya algo que merezca funcionar sin red.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: "Nexus",
    description: APP_DESCRIPTION,
    lang: "es",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: BRAND_BG,
    theme_color: BRAND_BG,
    categories: ["productivity", "lifestyle", "health"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        // El 68% central del lienzo, para que Android pueda recortarlo en
        // círculo o squircle sin comerse el escudo.
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      // El primero es el de entrenar: es el que se usa con prisa, de pie y en el
      // gimnasio, y desde el atajo se llega en un toque en vez de tres.
      { name: "Empezar sesión", short_name: "Entrenar", url: "/gimnasio/sesion" },
      { name: "Hábitos de hoy", short_name: "Hábitos", url: "/habitos" },
      { name: "Constantes", short_name: "Salud", url: "/salud" },
      { name: "Patrimonio", short_name: "Finanzas", url: "/finanzas" },
    ],
  };
}
