import {
  BedDouble,
  Cake,
  Church,
  Eye,
  Landmark,
  type LucideIcon,
  Mountain,
  Sparkles,
  TramFront,
  TreePine,
  UtensilsCrossed,
  Wine,
} from "lucide-react";
import type { CSSProperties } from "react";
import type { FoodSection, PlaceCat, PriceTier } from "@/lib/trip-guide";

/**
 * Cada tipo de sitio: su nombre, su icono y su color. El color sale de los
 * tokens `--cat-*` acotados a `.trip-guide` (ver nexus.css), nunca de un hex.
 */
export const CATS: Record<PlaceCat, { label: string; icon: LucideIcon }> = {
  base: { label: "Hotel", icon: BedDouble },
  visita: { label: "Visitar", icon: Church },
  mirador: { label: "Vistas y paseos", icon: Eye },
  mercadillo: { label: "Mercadillos", icon: TreePine },
  experiencia: { label: "Experiencias", icon: Sparkles },
  museo: { label: "Museos", icon: Landmark },
  comer: { label: "Comer", icon: UtensilsCrossed },
  dulce: { label: "Cafés y dulces", icon: Cake },
  bebida: { label: "Bares", icon: Wine },
  transporte: { label: "Transporte", icon: TramFront },
  excursion: { label: "Excursiones", icon: Mountain },
};

/** El orden de los filtros: primero lo que se visita, al final la logística. */
export const CAT_ORDER: PlaceCat[] = [
  "visita",
  "mirador",
  "mercadillo",
  "experiencia",
  "comer",
  "dulce",
  "bebida",
  "museo",
  "excursion",
  "transporte",
];

/** El color de un tipo como variable `--c`, para que el hijo lo use con `var(--c)`. */
export const catColor = (cat: PlaceCat) => ({ "--c": `var(--cat-${cat})` }) as CSSProperties;

export const FOOD_SECTIONS: { value: FoodSection; label: string }[] = [
  { value: "desayuno", label: "Desayunos y cafés" },
  { value: "suizo", label: "Cocina suiza" },
  { value: "fondue", label: "Fondue y raclette" },
  { value: "rapido", label: "Rápido y barato" },
  { value: "dulce", label: "Dulces y chocolate" },
  { value: "especial", label: "Cena especial" },
  { value: "bares", label: "Bares y copas" },
];

export const PRICE_LABEL: Record<PriceTier, string> = {
  1: "< 25",
  2: "25–40",
  3: "40–60",
  4: "> 60",
};

export const DAY_LABEL = { jue: "Jue", vie: "Vie", sab: "Sáb", dom: "Dom" } as const;
