import { BrandLoader } from "@/components/BrandLoader";

/**
 * El splash de la carga inicial.
 *
 * **Es la única frontera Suspense de la app, y eso es deliberado.** Una frontera
 * exterior se resuelve en cuanto sus hijos *pueden* renderizar, y un hijo
 * mostrando su propio fallback ya cuenta como renderizable: si se añadiera un
 * `loading.tsx` en cualquier segmento interior, este splash aparecería doscientos
 * milisegundos y cedería el sitio a un esqueleto. Un splash que parpadea es peor
 * que no tener splash.
 *
 * Al ser la raíz un layout estático, este fallback se emite casi al instante
 * mientras el servidor resuelve la sesión y la página. Por eso llena la espera
 * en vez de añadirla — sin él, el navegador se queda en blanco uno o dos
 * segundos.
 *
 * La señal de las navegaciones internas vive en `PageTransition`, en cliente,
 * precisamente para no romper esta invariante.
 */
export default function Loading() {
  return (
    <div className="dot-grid splash-in fixed inset-0 z-50 grid place-items-center bg-background">
      {/* La doctrina pide texturizar las pantallas vacías: una carga que es un
          rectángulo liso con algo en el centro delata la plantilla. */}
      <div className="spotlight pointer-events-none absolute inset-0" />
      <div className="relative">
        <BrandLoader variant="splash" />
      </div>
    </div>
  );
}
