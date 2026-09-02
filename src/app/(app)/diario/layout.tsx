import { SubTabs } from "@/components/diario/SubTabs";
import { moduleByHref } from "@/components/nav-config";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";

const MODULE = moduleByHref("/diario");

/** El armazón del Diario: cabecera del módulo y sus tres subsecciones. */
export default function DiarioLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-8">
      <ModuleHeader item={MODULE} />
      <SubTabs />
      {children}
    </div>
  );
}
