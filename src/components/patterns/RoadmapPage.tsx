import type { NavItem } from "@/components/nav-config";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { RoadmapEmptyState } from "@/components/patterns/RoadmapEmptyState";

/**
 * La página completa de un módulo que todavía no tiene nada dentro: cabecera con
 * su raíl y su estado, y el bloque de lo que va a llevar.
 *
 * Existe para que los cuatro módulos aún sin construir no sean cuatro copias del
 * mismo JSX. En cuanto uno tenga contenido real, deja de usar esto y se escribe
 * su página de verdad — como ya han hecho Salud, Gimnasio, Objetivos y Diario.
 */
export function RoadmapPage({
  item,
  planned,
}: {
  item: NavItem;
  planned: string[];
}) {
  return (
    <div className="flex flex-col gap-12">
      <ModuleHeader item={item} />
      <RoadmapEmptyState item={item} planned={planned} />
    </div>
  );
}
