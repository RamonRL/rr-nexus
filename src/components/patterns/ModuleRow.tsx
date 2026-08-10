import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { NavItem } from "@/components/nav-config";
import { NavIcon } from "@/components/NavProgress";
import { modStyle } from "@/components/patterns/module";
import { cn } from "@/rr-design/components/cn";

/**
 * Fila densa del marcador de sistemas del panel: raíl en el hue del módulo,
 * icono, nombre, una cifra y una nota. Tabular y de terminal a propósito — es lo
 * contrario de trece tarjetas iguales con un icono en un círculo, que es
 * exactamente el layout que doctrine/00-philosophy.md prohíbe.
 *
 * `value` va en display tabular para que las cifras de todas las filas se
 * alineen verticalmente al leerlas en columna.
 */
export function ModuleRow({
  item,
  value,
  note,
  dim = false,
}: {
  item: NavItem;
  /** Cifra viva del módulo. Un guion largo si todavía no hay nada que contar. */
  value?: React.ReactNode;
  /** Aclaración corta a la derecha de la cifra. */
  note?: string;
  /** Módulos sin datos aún: se apagan sin desaparecer. */
  dim?: boolean;
}) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      style={modStyle(item.colorVar)}
      className={cn(
        "group relative flex items-center gap-3 py-2.5 pl-4 pr-2 outline-none",
        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        "hover:bg-surface-2/60 focus-visible:ring-2 focus-visible:ring-accent",
      )}
    >
      {/* El raíl crece con scaleY, no con height: animar propiedades de layout
          está prohibido por doctrine/04-motion.md (y además va a tirones). */}
      <span
        aria-hidden
        className={cn(
          "bg-mod absolute left-0 top-1/2 h-5 w-0.5 origin-center -translate-y-1/2 scale-y-75 rounded-r",
          "transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:scale-y-125",
          "motion-reduce:transition-none",
          dim && "opacity-50",
        )}
      />
      <NavIcon spinnerClassName="size-4">
        <Icon className={cn("text-mod size-4 shrink-0", dim && "opacity-60")} />
      </NavIcon>

      <span className="min-w-0 flex-1 truncate font-mono text-[0.72rem] uppercase tracking-[0.14em] text-foreground">
        {item.label}
      </span>

      {note ? (
        <span className="hidden shrink-0 font-editorial text-xs text-muted-foreground sm:inline">
          {note}
        </span>
      ) : null}

      <span
        className={cn(
          // w-24: la notación compacta de euros ("38,6 mil €") no cabe en w-16.
          "tabular w-24 shrink-0 text-right font-display text-lg leading-none",
          dim ? "text-muted-foreground/50" : "text-foreground",
        )}
      >
        {value ?? "—"}
      </span>

      {item.external ? (
        <ArrowUpRight className="size-3 shrink-0 text-muted-foreground/60" />
      ) : (
        <span aria-hidden className="w-3 shrink-0" />
      )}
    </Link>
  );
}
