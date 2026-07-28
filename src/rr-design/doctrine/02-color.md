# 02 · Color — semantic tokens, dual theme, oklch

Color in rr-design is **semantic** (you style with roles, never raw hex) and
**restrained** (neutrals do the heavy lifting; accent is an event).

## Everything is oklch

All colors are authored in `oklch(L C H)` — perceptual lightness, chroma, hue.
Why it matters for a portable system:

- **Consistent lightness** across hues: `oklch(0.68 … …)` reads equally bright
  whether it's red or green. Palettes stay balanced when you reskin.
- **Reskinning is a hue shift.** To move from arena red to indigo you mostly
  change H and nudge C; the L values (the whole light/dark structure) carry over.
- **`color-mix(in oklch, …)`** gives clean tints/shades and translucent accents
  without muddiness — we use it constantly for glows, borders, and washes.

## The semantic tokens

Neutrals (the 90% of the UI):

| Token | Role |
|-------|------|
| `bg` | Page background |
| `surface` / `surface-2` / `surface-3` | Card and raised surfaces, increasing elevation |
| `border` / `border-strong` | Hairlines; strong for emphasis/dividers |
| `muted` / `muted-foreground` | Muted fills; secondary text |
| `foreground` | Primary text |

Expressive roles (used sparingly):

| Token | Role |
|-------|------|
| `accent` (= `primary`) | The brand voice — active state, focus, primary buttons, live |
| `accent-2` | Supporting accent — depth, alternate category, texture gradients |
| `highlight` | Warm attention — badges, "new", awards |
| `success` / `warning` / `danger` | Status, always these three |

Tailwind utilities flow from the names: `bg-surface`, `text-muted-foreground`,
`border-border-strong`, `text-accent`, `bg-primary`, etc.

## Neutrals carry chroma and a hue

This is a rule, not a suggestion: **neutrals are never pure gray.** Each skin
picks a neutral hue and a whisper of chroma so surfaces feel tinted and alive:

- Stadium light: hue ~80 (warm newsprint). Stadium dark: hue ~260 (blue ink).
- Dusk: hue ~250–265 throughout (cool slate).

Pure `oklch(L 0 0)` grays are an AI tell. Give them `0.006`–`0.03` chroma.

## Dual theme with a mood

- **Dark is the default** and gets the richer treatment (glows read on dark).
- Light is a *character*, not an inversion — "newsprint", "paper", "chalk".
- The dark class lives on `<html>` (`.dark`); tokens are defined for `:root`
  (light) and `.dark`. See `tokens/skins/*.css`.
- Accents in dark are lighter and more saturated than in light (they glow);
  their foregrounds flip to near-black.

## Using accent well

- Big surfaces stay neutral. Accent appears on: primary action, focus ring,
  active nav item, selection, "live"/"now", hero moments, and the eyebrow rule.
- When accent is the star (a live card, a hero number), let it **glow**
  (`.glow-accent`, `--shadow-accent`, `.live-glow`). Everywhere else, keep it a
  thin line or small mark.
- Don't paint large blocks in accent; don't use more than the defined roles.
  A rainbow of accent colors is the fastest way to look generated.

## Category / scoped color (advanced)

When a product has parallel categories (e.g. the original had six scoring
categories, each its own hue), define an extra token set and, if a whole section
needs a different identity, **scope it**: a wrapper class that redefines the
color vars for its subtree (the original `.mj-arcade` sub-theme is the pattern).
This keeps the base palette clean while allowing a section to feel distinct.
Use `.glow-cat` (glows in `currentColor`) so one component works for every
category by just setting its text color.

## Reskin checklist

To create a new skin from `dusk.css`/`stadium.css`:

1. Pick accent (H,C), accent-2, highlight hues. Keep L values ~as-is.
2. Pick a neutral hue; apply it (with tiny chroma) to every neutral token.
3. Set the two accent foregrounds (near-white in light, near-black in dark, for contrast).
4. Sanity-check contrast (foreground on surface ≥ 4.5:1; accent-foreground on accent ≥ 4.5:1).
5. Choose fonts for the four roles (`01-typography.md`) and name the mood.
