import {
  Bed,
  Camera,
  MapPin,
  Plane,
  StickyNote,
  UtensilsCrossed,
  Waves,
} from "lucide-react";
import type { TripKind } from "@/lib/trips";

/**
 * El tipo de cada cosa del viaje: su icono, su tono y su nombre.
 *
 * El color aquí es información —un ferry y una playa no se leen igual— pero se
 * mantiene en tres tonos y no en siete: el transporte y el alojamiento, que son
 * lo que no se puede perder, llevan acento; lo que es disfrute va en el tono
 * secundario; y el resto en gris. Siete colores distintos serían un arcoíris.
 */
export const KINDS: {
  value: TripKind;
  label: string;
  plural: string;
  icon: typeof Plane;
  className: string;
}[] = [
  { value: "transporte", label: "Transporte", plural: "Transporte", icon: Plane, className: "text-accent" },
  { value: "alojamiento", label: "Alojamiento", plural: "Alojamiento", icon: Bed, className: "text-accent" },
  { value: "playa", label: "Playa", plural: "Playas", icon: Waves, className: "text-accent-2" },
  { value: "restaurante", label: "Restaurante", plural: "Comer y cenar", icon: UtensilsCrossed, className: "text-highlight" },
  { value: "plan", label: "Plan", plural: "Planes", icon: Camera, className: "text-accent-2" },
  { value: "sitio", label: "Sitio", plural: "Sitios que ver", icon: MapPin, className: "text-muted-foreground" },
  { value: "nota", label: "Nota", plural: "Notas", icon: StickyNote, className: "text-muted-foreground" },
];

export const kindMeta = (kind: string) => KINDS.find((k) => k.value === kind) ?? KINDS[6];

/** El orden en que se listan las ideas: primero lo que se disfruta. */
export const IDEA_ORDER: TripKind[] = [
  "playa",
  "restaurante",
  "plan",
  "sitio",
  "transporte",
  "alojamiento",
  "nota",
];
