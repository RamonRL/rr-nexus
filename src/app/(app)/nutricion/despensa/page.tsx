import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { moduleByHref } from "@/components/nav-config";
import { FoodSelector } from "@/components/nutricion/FoodSelector";
import { ModuleHeader } from "@/components/patterns/ModuleHeader";
import { getFoodPreferences } from "@/db/queries";

const MODULE = moduleByHref("/nutricion");

export const metadata: Metadata = {
  title: "Despensa · Nutrición",
  description: "Qué alimentos entran en el plan y cuáles no.",
};

/** La despensa: de lo que se marque aquí sale el plan semanal. */
export default async function DespensaPage() {
  const prefs = await getFoodPreferences();

  return (
    <div className="flex flex-col gap-8">
      <ModuleHeader
        item={MODULE}
        actions={
          <Link
            href="/nutricion"
            className="inline-flex items-center gap-1.5 font-mono text-[0.58rem] uppercase tracking-[0.18em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="size-3" />
            Volver al plan
          </Link>
        }
      />
      <FoodSelector initial={prefs} />
    </div>
  );
}
