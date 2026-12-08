/**
 * El tema claro u oscuro. Vive en una cookie y no en localStorage para que el
 * servidor pinte ya el `<html>` con su clase: sin eso, cada carga en claro
 * arrancaría en oscuro y daría un fogonazo antes de cambiar.
 */
export const THEME_COOKIE = "rr_theme";

export type Theme = "light" | "dark";

/** Lo que no sea «light» es oscuro: oscuro es el de siempre y el de por defecto. */
export const themeFrom = (value: string | undefined): Theme => (value === "light" ? "light" : "dark");
