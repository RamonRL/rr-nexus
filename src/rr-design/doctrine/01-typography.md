# 01 · Typography — the four roles

Type is the loudest instrument in rr-design. Get this right and the rest follows.

## The four roles

| Role | Class | Character | Used for |
|------|-------|-----------|----------|
| **Display** | `.font-display` | Condensed, heavy (800), UPPERCASE, tight leading (0.92), slight negative tracking | Hero titles, big numbers/scores, section headers that should shout, stat callouts |
| **Editorial** | `.font-editorial` | Relaxed reading face, weight 400, line-height 1.55, `<strong>` jumps to 800 | Body copy, article/news content, descriptive prose, empty-state explanations |
| **Sans (UI)** | `font-sans` (default `body`) | Neutral, legible, 400–700 | Buttons, inputs, nav, tables, most interface text |
| **Mono** | `.font-mono` | Monospace, `tnum`, used UPPERCASE with wide tracking | Eyebrows, labels, codes, metadata, timestamps, legends |

The default `body` font is the UI sans, so most text needs no class. You reach
for `.font-display`, `.font-editorial`, and `.font-mono` deliberately.

## Recommended families (Google Fonts, load via next/font)

The original skin (and a great default):

- **Display** → `Big Shoulders` (condensed grotesque display). Alternatives:
  Archivo Expanded (inverse energy), Anton, Oswald.
- **Editorial** → `Mona Sans` (variable grotesque with wght+wdth; load 400 +
  800 + italic). Alternatives for a more literary product: Newsreader,
  Fraunces, Source Serif.
- **Sans** → `DM Sans`. Alternatives: Inter, Geist, Hanken Grotesk.
- **Mono** → `JetBrains Mono`. Alternatives: Geist Mono, IBM Plex Mono, Space Mono.

Wire them with `../fonts/fonts.ts`. Keep the four *roles* even when you swap
families — that's the invariant.

## The mono eyebrow — the signature move

A small uppercase mono label above a title or on metadata. This is the single
most recognizable rr-design detail. Recipe:

```tsx
<span className="font-mono text-[0.6rem] uppercase tracking-[0.32em] text-muted-foreground">
  Section label
</span>
```

- Size: `0.55rem`–`0.7rem` (it's small on purpose).
- Tracking: `0.28em`–`0.32em` (wide — this is what sells it).
- Color: `text-muted-foreground` for calm, `text-accent` when it should lead.
- Often paired with a 1px accent rule beside it (`<span className="h-px w-4 bg-accent" />`).

Use it on: page headers (eyebrow above the H1), card headers (the code/label +
status), legends, table column groups, timestamps, "step 1 of 4" markers.

## Display type — the scoreboard voice

`.font-display` is uppercase and condensed by construction. Use it big:

- Hero/page titles: `text-4xl`–`text-7xl`.
- Numbers that matter (scores, counts, rankings): pair with `.tabular` so digits
  don't wobble. A big `.font-display .tabular` number is a hero in itself.
- Don't use it for paragraphs or long labels — it's a shout, not a sentence.

## Editorial body — the reading voice

`.font-editorial` at 400 with 1.55 line-height is for anything meant to be
*read* (news articles, long descriptions, onboarding copy). The trick is the
`<strong>`: it jumps to weight 800, giving a +400 contrast that makes emphasis
feel typeset, not bold-by-default. Prefer it over `font-sans` whenever text is
prose rather than interface.

## Hierarchy defaults

- Page title: `.font-display` + eyebrow above it (see `05-components.md#pageheader`).
- Section title: `.font-display` `text-2xl`–`text-3xl`, or a mono eyebrow if the
  section is secondary.
- Body: `.font-editorial` for prose, `font-sans` for UI.
- Metadata/labels: `.font-mono` uppercase wide-tracked.
- Numbers: `.font-display .tabular` (big) or `font-mono tabular` (inline).

## Don'ts

- Don't set the whole app in one font (AI tell #6).
- Don't use `.font-display` in sentence case or for body — it's uppercase-condensed by design.
- Don't forget `.tabular` on any number that updates live (scores, timers, counts).
- Don't make the eyebrow big or narrow-tracked — small + wide is the whole point.
