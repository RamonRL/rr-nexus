import Image from "next/image";
import logoImg from "@/assets/brand/logo.png";
import { cn } from "@/rr-design/components/cn";

/**
 * La marca de carga de RR Nexus.
 *
 * Es **una sola pieza a dos tamaños**: la misma en el splash de la carga inicial
 * y en el velo del cambio de pestaña. Si cada momento dibujara su propio
 * indicador, dejarían de parecer un sistema y pasarían a parecer dos parches.
 *
 * El motivo no es un spinner genérico sino el de la marca: el monograma cromado
 * con su halo respirando, y debajo la regla de neón —la línea cian que enmarca
 * "NEXUS" en el logo— convertida en una barra que barre. Es lo primero que se ve
 * de la app y merece decir de quién es.
 */
export function BrandLoader({
  variant = "splash",
  label = "Cargando",
}: {
  /** `splash` para la carga inicial a pantalla completa; `overlay` para navegar. */
  variant?: "splash" | "overlay";
  label?: string;
}) {
  const splash = variant === "splash";

  return (
    <div
      // `status` y no `alert`: informa sin robar el foco ni interrumpir al lector.
      role="status"
      aria-live="polite"
      className={cn("flex flex-col items-center", splash ? "gap-6" : "gap-3.5")}
    >
      <Image
        src={logoImg}
        alt=""
        priority
        sizes={splash ? "112px" : "56px"}
        className={cn("brand-halo w-auto", splash ? "size-24 sm:size-28" : "size-12")}
      />

      {/* La regla de neón, en movimiento. El carril mantiene el ancho para que
          nada se desplace cuando el segmento entra y sale. */}
      <span
        aria-hidden
        className={cn(
          "relative block overflow-hidden rounded-full bg-border/60",
          splash ? "h-px w-28" : "h-px w-16",
        )}
      >
        <span className="brand-sweep absolute inset-y-0 left-0 w-1/3 rounded-full bg-accent" />
      </span>

      <span
        className={cn(
          "font-mono uppercase text-muted-foreground",
          splash
            ? "text-[0.58rem] tracking-[0.32em]"
            : "text-[0.5rem] tracking-[0.26em]",
        )}
      >
        {label}
      </span>
    </div>
  );
}
