"use client";

import { usePathname } from "next/navigation";
import { BrandLoader } from "@/components/BrandLoader";
import { usePendingNav } from "@/components/NavProgress";
import { cn } from "@/rr-design/components/cn";

/**
 * La transición del contenido: su entrada al llegar y su velo al marcharse.
 *
 * Dos detalles que no son adorno:
 *
 * **La `key` con el pathname.** Un layout no se remonta al navegar, así que sin
 * ella la animación de entrada solo ocurriría una vez, en la carga inicial.
 * Cambiando la key en cada ruta, el envoltorio se remonta y la entrada se repite
 * — es la misma pieza que hace de transición desde el splash y de transición
 * entre pestañas.
 *
 * **El velo llega tarde a propósito.** El retardo de 150 ms vive en el CSS de
 * `.nav-veil`, y la vuelta no lo tiene: una navegación ya prefetcheada resuelve
 * antes de que empiece a atenuarse y no se ve nada. Sin esa asimetría, cada clic
 * rápido sería un destello.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const pending = usePendingNav();

  return (
    <div className="relative">
      <div
        key={pathname}
        className={cn(
          "page-in nav-veil",
          pending ? "nav-veil-on" : "nav-veil-off",
        )}
        // Mientras el contenido está atenuado no debe ser leído ni tabulable:
        // ya no es el estado actual de la app. En React 19 `inert` es un
        // atributo booleano de verdad, así que se pasa como tal — una cadena
        // vacía se interpretaría como `false`.
        aria-busy={pending || undefined}
        inert={pending}
      >
        {children}
      </div>

      {pending ? (
        // Desplazado hacia abajo con un desplazamiento fijo y no centrado ni
        // pegajoso: centrarlo en una página larga lo dejaría fuera de la
        // pantalla, y `sticky` no empuja el elemento hacia abajo mientras la
        // página está sin desplazar. Catorce rem lo dejan por debajo de la
        // cabecera del módulo y de la tira de subsecciones.
        <div className="pointer-events-none absolute inset-x-0 top-56 z-10 flex justify-center">
          <BrandLoader variant="overlay" />
        </div>
      ) : null}
    </div>
  );
}
