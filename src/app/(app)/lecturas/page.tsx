import type { Metadata } from "next";
import { moduleByHref } from "@/components/nav-config";
import { RoadmapPage } from "@/components/patterns/RoadmapPage";

const MODULE = moduleByHref("/lecturas");

export const metadata: Metadata = {
  title: "Lecturas",
  description: MODULE.blurb,
};

export default function LecturasPage() {
  return (
    <RoadmapPage
      item={MODULE}
      planned={[
        "Leyendo ahora, terminado y abandonado — con el motivo del abandono",
        "Notas y frases marcadas por libro",
        "Series y películas, en la misma lista: es el mismo tiempo",
        "Pendientes, ordenados por ganas y no por fecha de compra",
        "Cuántas páginas al mes, para ver si el hábito de leer es real",
      ]}
    />
  );
}
