# 03 · Depth & texture — the "not flat" layer

If typography is the personality, texture is the proof a human cared. This is
the layer most AI-generated UIs skip, and skipping it is why they look flat.

## Spacing & radius

- **Radius scale**: `--radius-xs` 0.25 → `--radius-2xl` 2rem. Default cards use
  `md` (0.75rem)–`lg` (1rem). Reserve `xl`/`2xl` for heroes and modals. Small,
  calm corners are the baseline; big radii are a deliberate accent.
- **Spacing has hierarchy.** Do not pad everything the same. Tight metadata
  rows (`py-1`), comfortable card bodies (`p-4`–`p-6`), generous hero sections.
  Uniform 16px everywhere is an AI tell — vary it to create rhythm.
- **Borders are structure.** A 1px `border` (subtle, tinted) defines most
  surfaces. `border-strong` for dividers and emphasis. Dashed borders for
  "pending/placeholder/secondary" (e.g. an unfilled slot, a third-place card).

## Elevation is quiet; glow is loud

Two kinds of depth, used for different jobs:

- **Ambient elevation** (`--shadow-elev-1`, `--shadow-elev-2`): soft, neutral,
  barely-there. This is your everyday shadow. Don't spam `shadow-md` — most
  cards need only a border + surface color, maybe `elev-1`.
- **Accent glow** (`--shadow-accent`, `--shadow-accent-2`, `.glow-accent`,
  `.live-glow`): expressive, colored, for the one element that's *alive* — a
  live card, the hero CTA, a winning score. Rare by design; that's what makes it
  read as special.

Rule of thumb: if more than ~2 things on a screen glow, none of them do.

## The texture utilities

All defined in `tokens/theme.css`, all skin-aware (they mix the accent colors):

- **`body::before` film grain** — always on, opacity ~0.05, `mix-blend overlay`.
  Non-negotiable. It unifies every surface under one printed texture. This is
  the highest-leverage anti-flat detail in the whole system.
- **`.dot-grid`** — fine ruled grid (stat-sheet / blueprint feel). Good behind
  data sections, empty states, hero backdrops.
- **`.spotlight`** — two-corner radial stage lighting in accent + accent-2. For
  heroes and section backdrops that need a focal glow.
- **`.halftone`** — retro-print dots. A small decorative accent, not a full bg.
- **`.stripe`** — diagonal hazard stripes (`--stripe`). Dividers, tags, "caution"
  moments, the edge of a featured card.
- **`.cut-corner`** — clips one corner like a stamped trading card. For badges,
  featured tiles, anything that should feel like an object.

## How to use texture without overdoing it

- **One texture per surface, low opacity.** Grain is global; add *at most* one
  of grid/spotlight/halftone to a given section.
- **Texture goes behind content, never fights it.** Keep it subtle enough that
  text contrast is unaffected (grid/halftone at low-alpha via `color-mix`).
- **Reach for it on the "empty" screens.** Backgrounds, heroes, empty states,
  and section dividers are where texture earns its keep — a plain section gets a
  `.dot-grid` or `.spotlight` and instantly looks authored.
- **Physical metaphors.** `cut-corner` + a mono code label turns a card into a
  "ticket"/"trading card". Small object-like touches beat flat rectangles.

## The depth recipe for a typical card

```
border border-border  →  structure
bg-surface            →  tinted, not white/black
rounded-md            →  calm corner
(optional) elev-1     →  faint ambient lift
mono eyebrow inside   →  the label
```

That's the default. Upgrade to glow + `border-accent` only when the card is
live/active/featured.
