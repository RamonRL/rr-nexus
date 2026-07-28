import type { NavItem } from "@/components/nav-config";
import { modStyle, statusMeta } from "@/components/patterns/module";
import { StatusPill } from "@/components/patterns/StatusPill";
import { cn } from "@/rr-design/components/cn";
import { PageHeader } from "@/rr-design/components/PageHeader";

/**
 * La cabecera de todo módulo. Envuelve el `PageHeader` de rr-design (sin
 * tocarlo) con dos cosas que son de nexus: el raíl vertical en el hue del módulo
 * marcando el borde izquierdo, y el estado de roadmap a la derecha.
 *
 * El raíl es deliberadamente lo único que lleva el color del módulo aquí: la
 * regla del eyebrow se queda en azur. Un tono por pantalla, no dos.
 */
export function ModuleHeader({
  item,
  actions,
  className,
}: {
  item: NavItem;
  actions?: React.ReactNode;
  className?: string;
}) {
  const status = statusMeta[item.status];

  return (
    <header
      style={modStyle(item.colorVar)}
      className={cn("relative pl-5 sm:pl-6", className)}
    >
      <span
        aria-hidden
        className="bg-mod absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full"
      />
      <PageHeader
        eyebrow={item.eyebrow}
        title={item.label}
        description={item.blurb}
        actions={
          <div className="flex items-center gap-4">
            {actions}
            <StatusPill label={status.label} tone={status.tone} />
          </div>
        }
      />
    </header>
  );
}
