import type { Metadata } from "next";
import { moduleByHref } from "@/components/nav-config";
import { RoadmapPage } from "@/components/patterns/RoadmapPage";

const MODULE = moduleByHref("/hogar");

export const metadata: Metadata = {
  title: "Hogar",
  description: MODULE.blurb,
};

export default function HogarPage() {
  return (
    <RoadmapPage
      item={MODULE}
      planned={[
        "Suscripciones activas con su coste anual real, no el mensual",
        "Aviso antes de cada renovación, con tiempo de cancelar",
        "Mantenimiento recurrente: filtros, revisiones, seguros",
        "Inventario de lo que tiene garantía, con la factura",
        "Total de gasto fijo del hogar, enganchado con Finanzas",
      ]}
    />
  );
}
