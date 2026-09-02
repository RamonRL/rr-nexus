import type { JournalKind, Verdict } from "@/lib/journal";

/**
 * El módulo tal y como llega al cliente.
 *
 * No es `NavItem`: ese lleva el icono como componente, y una función no cruza la
 * frontera servidor→cliente. Aquí solo viajan los tres campos que se pintan.
 */
export type ModuleOption = { href: string; label: string; colorVar: string };

/**
 * El tono de cada tipo de entrada. El color aquí es información, no adorno: un
 * error en rojo y una decisión en el resalte se distinguen sin leer la etiqueta.
 */
export const KINDS: { value: JournalKind; label: string; className: string }[] = [
  { value: "nota", label: "Nota", className: "text-muted-foreground" },
  { value: "aprendizaje", label: "Aprendizaje", className: "text-accent-2" },
  { value: "error", label: "Error", className: "text-danger" },
  { value: "decision", label: "Decisión", className: "text-highlight" },
];

export const kindMeta = (kind: string) =>
  KINDS.find((k) => k.value === kind) ?? KINDS[0];

export const VERDICTS: { value: Verdict; label: string; className: string }[] = [
  { value: "acertada", label: "Acertada", className: "text-success" },
  { value: "fallida", label: "Fallida", className: "text-danger" },
  { value: "sin-datos", label: "Sin datos", className: "text-muted-foreground" },
];

export const verdictMeta = (verdict: string | null) =>
  VERDICTS.find((v) => v.value === verdict) ?? null;

/** El ánimo se enseña como punto: cinco pasos del rojo al verde del sistema. */
export const MOOD_CLASS = [
  "bg-danger",
  "bg-warning",
  "bg-muted-foreground",
  "bg-accent-2",
  "bg-success",
] as const;

export const MOOD_LABEL = ["Mal día", "Flojo", "Normal", "Bueno", "Gran día"] as const;
