import {
  Coins,
  Database,
  Landmark,
  KeyRound,
  Languages,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";

/**
 * Las seis áreas de El Plan. Cada una es un archivo en `src/content/el-plan/`
 * (investigado y citado) más una página en `/el-plan/[area]`.
 */
export type PlanArea = {
  slug: string;
  title: string;
  eyebrow: string;
  summary: string;
  icon: LucideIcon;
};

export const planAreas: PlanArea[] = [
  {
    slug: "marco-legal",
    title: "Marco legal",
    eyebrow: "Residencia y trabajo",
    summary:
      "Permisos L/B/C, el Anmeldung, el seguro médico obligatorio, la fiscalidad y qué cambia si no estamos casados.",
    icon: Landmark,
  },
  {
    slug: "trabajo-ramon",
    title: "Trabajo — yo",
    eyebrow: "Data / ML Engineer",
    summary:
      "Demanda, salarios por tres fuentes, canales de búsqueda y el peso real del Arbeitszeugnis suizo.",
    icon: Database,
  },
  {
    slug: "trabajo-pareja",
    title: "Trabajo — enfermería",
    eyebrow: "Homologación y mercado",
    summary:
      "El reconocimiento del título vía la Cruz Roja Suiza, el B2 obligatorio y la escasez con mandato popular.",
    icon: Stethoscope,
  },
  {
    slug: "aleman",
    title: "Alemán",
    eyebrow: "El reto lingüístico",
    summary:
      "Mapa de idiomas suizo, Hochdeutsch vs. dialecto, y cuánto alemán hace falta realmente para cada uno.",
    icon: Languages,
  },
  {
    slug: "vivienda",
    title: "Vivienda",
    eyebrow: "Alquiler y mudanza",
    summary:
      "El dossier de candidatura, la paradoja del certificado de deudas y por qué nadie compra al llegar.",
    icon: KeyRound,
  },
  {
    slug: "finanzas",
    title: "Finanzas",
    eyebrow: "Impuestos y ahorro",
    summary:
      "Qué cantón deja más ahorro neto real, el convenio de doble imposición y la seguridad social.",
    icon: Coins,
  },
];

export function planAreaBySlug(slug: string): PlanArea | undefined {
  return planAreas.find((a) => a.slug === slug);
}
