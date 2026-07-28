# CLAUDE.md — building in the rr-design style

You are building (or restyling) a product using **rr-design**, a personal design
system. Your job is to make it look and feel like it was crafted by a designer
with a strong point of view — **never** like a website generated in a few
prompts. This file is your contract. Follow it exactly.

> **Copy this file into the root of any new project** (as its `CLAUDE.md`) and
> copy the `tokens/`, `fonts/`, and `components/` folders in. From then on,
> every screen you build should obey this doctrine.

## Read first (in order)

The full reasoning lives in `doctrine/`. Read these before designing anything:

1. `doctrine/00-philosophy.md` — the thesis and the **anti-patterns you must avoid**.
2. `doctrine/01-typography.md` — the four type roles + the mono eyebrow signature.
3. `doctrine/02-color.md` — semantic tokens, oklch, dual theme.
4. `doctrine/03-depth-texture.md` — the grain/grid/glow layer that kills flatness.
5. `doctrine/04-motion.md` — one easing, reduced-motion always.
6. `doctrine/05-components.md` — composition patterns to rebuild.
7. `doctrine/06-ux-patterns.md` — product-level patterns and the proven stack.

## Setup for a new project

1. **Stack** (recommended, see `06-ux-patterns.md`): Next.js 15 App Router +
   React 19 + TypeScript + Tailwind v4 + shadcn/Radix + lucide-react + sonner.
2. **Deps**: `npm i clsx tailwind-merge` (for `components/cn.ts`),
   `tailwindcss-animate`.
3. **Tokens**: copy `tokens/` in. In your global stylesheet, import a skin then
   the theme (order matters):
   ```css
   @import "@/tokens/skins/dusk.css";   /* or stadium.css, or your own */
   @import "@/tokens/theme.css";
   ```
4. **Fonts**: copy `fonts/fonts.ts`, spread `fontVariables` onto `<html>` and add
   the `dark` class there (dark is the default):
   ```tsx
   <html lang="es" className={`${fontVariables} dark`} suppressHydrationWarning>
   ```
5. **Components**: copy `components/` (cn, Reveal, PageHeader, EmptyState) and
   scaffold the shadcn primitives listed in `05-components.md`, restyled to tokens.

## The hard rules (do not violate without a stated reason)

- **Grain is always on** (`body::before` in `theme.css`). Never disable it.
- **Every page opens with a `PageHeader`** (mono eyebrow → display title).
- **Use the four type roles deliberately.** Mono uppercase wide-tracked for
  labels/eyebrows; condensed display for titles/numbers; editorial for prose.
- **Style with semantic tokens only** (`bg-surface`, `text-accent`,
  `border-border`…). Never hard-code hex. Neutrals are never pure gray.
- **Accent is an event.** Big surfaces neutral; accent on state/focus/live/hero,
  and only then may it glow. No rainbow UIs.
- **Texture the empty screens.** Empty states, heroes, loading, errors get a
  `.dot-grid`/`.spotlight` backdrop and real copy — never a bare rectangle.
- **Motion: one easing** `cubic-bezier(0.2,0.8,0.2,1)`, transform/opacity/filter
  only, and a `prefers-reduced-motion` branch every time.
- **No AI-tell layouts**: no flat centered hero + 3 equal icon cards; no
  emoji-as-icons; no uniform 16px everything; no gradient-text headings; no
  generic social-row footer. (Full list in `00-philosophy.md`.)

## To reskin for this product's topic

Follow the checklist in `02-color.md`: copy `tokens/skins/dusk.css`, shift the
accent/accent-2/highlight hues and the neutral hue, set accent foregrounds,
check contrast, choose the four fonts (`01-typography.md`), and name the mood.
Keep every invariant; change only the skin.

## Before you ship a screen

Run the test from `00-philosophy.md`: *"Would someone assume a human designer
with a point of view made this, or a prompt?"* If it's not clearly the former,
add texture, sharpen the type hierarchy, and let one element be confidently big.
