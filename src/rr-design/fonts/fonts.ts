/*
 * ATELIER · font wiring for Next.js (next/font/google).
 *
 * Four roles, each bound to a CSS variable that theme.css reads:
 *   --font-display-loaded    condensed heavy display (Big Shoulders)
 *   --font-editorial-loaded  reading body w/ a strong 800 (Mona Sans)
 *   --font-sans-loaded       UI / controls (DM Sans)
 *   --font-mono-loaded       wide-tracked labels & numbers (JetBrains Mono)
 *
 * Usage — spread the variables onto <html> (or <body>):
 *
 *   import { fontVariables } from "@/fonts/fonts";
 *   <html className={`${fontVariables} dark`} suppressHydrationWarning> … </html>
 *
 * To reskin: keep the four roles, swap the imported families. Pairings that
 * hold the rr-design character live in ../doctrine/01-typography.md.
 */
import { Big_Shoulders, DM_Sans, JetBrains_Mono, Mona_Sans } from "next/font/google";

const display = Big_Shoulders({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "700", "800", "900"],
  variable: "--font-display-loaded",
  display: "swap",
});

// Reading body. Load 800 too — <strong> jumps +400 for real contrast.
const editorial = Mona_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
  variable: "--font-editorial-loaded",
  display: "swap",
});

const sans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans-loaded",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono-loaded",
  display: "swap",
});

/** Space-separated className with all four font CSS variables. */
export const fontVariables = `${display.variable} ${editorial.variable} ${sans.variable} ${mono.variable}`;
