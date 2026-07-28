import type { Metadata } from "next";
import { moduleByHref } from "@/components/nav-config";
import { RoadmapPage } from "@/components/patterns/RoadmapPage";

const MODULE = moduleByHref("/viajes");

export const metadata: Metadata = {
  title: "Viajes",
  description: MODULE.blurb,
};

export default function ViajesPage() {
  return (
    <RoadmapPage
      item={MODULE}
      planned={[
        "Viajes hechos, con fechas, sitios y lo que costaron de verdad",
        "Lista de los que quiero hacer, con época del año recomendable",
        "Gasto por viaje, enganchado con Finanzas",
        "Lo que aprendí de cada uno: qué repetiría y qué no",
        "Documentos y reservas del viaje en marcha, a mano y sin buscar en el correo",
      ]}
    />
  );
}
