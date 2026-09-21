import type { Metadata } from "next";
import { moduleByHref } from "@/components/nav-config";
import { RoadmapPage } from "@/components/patterns/RoadmapPage";

const MODULE = moduleByHref("/el-plan");

export const metadata: Metadata = {
  title: "El Plan",
  description: MODULE.blurb,
};

export default function ElPlanPage() {
  return (
    <RoadmapPage
      item={MODULE}
      planned={[
        "Requisitos laborales para mí (Data Engineer/ML) por cantón y permiso de trabajo",
        "Requisitos de homologación del título de enfermería de mi pareja (Cruz Roja Suiza)",
        "Búsqueda de empleo mía: candidaturas activas, dónde está cada una y qué toca a continuación",
        "Búsqueda de empleo de mi pareja: hospitales y clínicas objetivo por cantón",
        "Progreso de alemán de los dos, con el nivel exigido por cada tipo de puesto",
        "Búsqueda de vivienda: cantón, presupuesto y qué documentación pide cada casero",
        "Checklist de documentación: visado, permiso de residencia, apostillas, traducciones juradas, seguro médico",
        "Comparativa de coste de vida y ahorro real por cantón, enganchada con Finanzas",
        "Cronograma con los hitos del año y año y medio hasta la mudanza",
        "Notas sueltas: dudas, cosas por mirar, contactos que puedan ayudar",
      ]}
    />
  );
}
