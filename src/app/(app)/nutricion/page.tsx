import type { Metadata } from "next";
import { moduleByHref } from "@/components/nav-config";
import { FoodSelector } from "@/components/nutricion/FoodSelector";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { getFoodPreferences } from "@/db/queries";

const MODULE = moduleByHref("/nutricion");

export const metadata: Metadata = {
  title: "Nutrición",
  description: MODULE.blurb,
};

/**
 * Primera pieza del módulo: la despensa. El plan semanal se construye sobre lo
 * que se marque aquí, así que va antes que nada.
 */
export default async function NutricionPage() {
  const prefs = await getFoodPreferences();

  return (
    <div className="flex flex-col gap-8">
      <ModuleHeader item={MODULE} />
      <FoodSelector initial={prefs} />
    </div>
  );
}
