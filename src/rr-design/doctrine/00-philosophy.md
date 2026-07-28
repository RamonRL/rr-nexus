# 00 · Philosophy — why this doesn't look AI-generated

rr-design is a design system distilled from a product that was refined over
hundreds of iterations until it stopped looking like "a website an AI made in
five prompts." This document is the taste behind the tokens. Read it before you
touch a pixel. The rest of the doctrine is the *how*; this is the *why*.

## The one-line thesis

> The generic AI look is **flat, evenly-spaced, centered, and safe.** We are
> **textured, typographically loud, editorially opinionated, and physical.**

Everything below serves that contrast.

## The seven principles

1. **Texture over flatness.** A faint film grain sits over the entire app
   (`body::before`, opacity ~0.05). Surfaces get ruled grids, halftones,
   spotlights, hazard stripes. Nothing is a pure flat fill. This single habit is
   the biggest tell that a human cared. Never ship a screen that is only solid
   rectangles on a solid background.

2. **Typographic contrast is the design.** Four type roles, used with nerve: a
   heavy **condensed uppercase display** for anything that should feel like a
   scoreboard or a headline; a **reading serif/grotesque body** with a real
   `<strong>` (weight jumps +400); a neutral **UI sans**; and a **wide-tracked
   uppercase mono "eyebrow"** for labels, codes, metadata. The interplay of
   these four — not color, not shadows — carries the personality.

3. **The mono eyebrow is a signature.** Small, uppercase, letter-spacing
   `0.28em`–`0.32em`, in muted or accent color, sitting above titles and on
   metadata. It appears everywhere (page headers, card headers, legends). If a
   section feels generic, it's usually missing its eyebrow.

4. **Two themes with a mood, not a toggle.** Light isn't "white"; it's *warm
   newsprint*. Dark isn't "#111"; it's *deep colored ink under stadium lights*.
   Neutrals carry a chroma and a hue (never pure gray). Dark is the default.

5. **Color is semantic and restrained.** One accent voice, one supporting
   accent, one warm highlight, plus success/warning/danger. Big surfaces stay
   neutral; accent shows up on state, focus, live, and heroes — then it can
   *glow*. Rainbow UIs are an AI tell; disciplined accent is not.

6. **Motion is one confident easing, always escapable.** Every transition uses
   `cubic-bezier(0.2, 0.8, 0.2, 1)`, animates only transform/opacity/filter, and
   has a `prefers-reduced-motion` off-switch. Reveal-on-scroll and staggered
   entrances make the page feel authored; jittery or ever-present motion does
   not.

7. **Composition has rhythm, not a grid of identical cards.** Vary card sizes,
   let heroes breathe, align things off-center on purpose, use asymmetry.
   The default AI layout is N equal cards in a centered grid — avoid it unless
   the data genuinely is a uniform set.

## The anti-patterns — never do these

These are the things that instantly read as "generated." Treat as forbidden
unless there's a deliberate reason:

- **Flat solid-color hero** with a centered H1 + subtitle + two pill buttons.
- **Three equal feature cards** with a lucide icon in a circle, a bold line, and
  two lines of gray text — evenly spaced, centered.
- **Pure grayscale neutrals** (`#f9fafb`, `#111827`) with a single blue accent.
- **Emoji as iconography** in product UI. Use a real icon set (lucide) or SVGs.
- **Uniform 16px everything** — same padding, same radius, same gap, no hierarchy.
- **Default system font** or a single font for the whole app.
- **Drop shadows on everything** (`shadow-md` spam) as the only sense of depth.
- **Gradient text** on headings as the "wow" moment.
- **Centered everything.** Editorial layouts have a left edge and a rhythm.
- **A "Powered by / Built with" generic footer** with social icons in a row.

If a screen has three of these, it looks generated. Replace them with: texture,
a mono eyebrow, condensed display type, a real accent moment, and asymmetry.

## The test

Before shipping a screen, ask: *"If I saw this on Dribbble with no author, would
I assume a human designer with a point of view made it, or a prompt?"* If the
latter, add texture, sharpen the type hierarchy, and give one element the
confidence to be big.

## What is invariant vs. what is skin

Your signature is the **system and the taste**, not the specific football green.
Portable across every future product:

- The four type roles and how they interplay (esp. the mono eyebrow + condensed display).
- The dual-theme-with-mood approach and neutrals-carry-chroma rule.
- The texture layer (grain always; grids/spotlights/halftones as needed).
- The single-easing, reduced-motion-respecting motion language.
- The composition patterns (see `05-components.md`, `06-ux-patterns.md`).

Swappable per product (the "skin", see `tokens/skins/`):

- The exact hues of accent / accent-2 / highlight and the neutral hue.
- The specific font families feeding the four roles.
- The mood words (stadium/newsprint → whatever fits the new topic).

Keep the invariants; reskin the rest. That is how ten different products can
still, unmistakably, be *yours*.
