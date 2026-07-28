import type { Metadata } from "next";
import { moduleByHref } from "@/components/nav-config";
import { RoadmapPage } from "@/components/patterns/RoadmapPage";

const MODULE = moduleByHref("/nutricion");

export const metadata: Metadata = {
  title: "Nutrición",
  description: MODULE.blurb,
};

export default function NutricionPage() {
  return (
    <RoadmapPage
      item={MODULE}
      planned={[
        "Registrar las comidas del día sin pesar cada gramo",
        "Recetas que repito, con sus macros ya calculados",
        "Objetivo de proteína diaria, que es el único que fallo",
        "Lista de la compra generada desde las recetas de la semana",
        "Cruzar el peso de Salud con lo que comí las dos semanas antes",
      ]}
    />
  );
}
