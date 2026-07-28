# 04 · Motion — one easing, always escapable

Motion in rr-design makes pages feel *authored* — entrances, reveals, and state
changes have intent. It never fidgets and it never blocks accessibility.

## The three rules

1. **One signature easing:** `cubic-bezier(0.2, 0.8, 0.2, 1)`. Fast out of the
   gate, gentle landing. Use it for essentially every entrance/transition.
   Linear only for continuous loops (marquee, spinners).
2. **Animate transform / opacity / filter only.** Never animate layout
   properties (width, top, margin). This keeps everything on the GPU and smooth
   on mid-range phones. Add `will-change` on heavy reveals.
3. **Every animation has a `prefers-reduced-motion: reduce` off-switch.** No
   exceptions. Under reduced motion, `.reveal` becomes instantly visible and the
   rest set `animation: none`.

## The vocabulary (in `tokens/theme.css`)

- **`.rise-in`** — mount entrance: fade + 12px lift over 0.6s. For content that
  appears on load.
- **`.reveal` + `.reveal-{up,down,left,right,scale,fade}`** — scroll reveal.
  Element starts hidden/offset; a client `IntersectionObserver` adds
  `.is-visible` when it enters the viewport. Stagger siblings with inline
  `transition-delay` (e.g. `style={{ transitionDelay: \`${i * 60}ms\` }}`).
  See `../components/Reveal.tsx`.
- **`.live-glow`** — pulsing accent halo for "happening now".
- **`.marquee` / `.marquee-fast`** — infinite horizontal ticker.
- **Timings**: micro-interactions 150–220ms; entrances 350–600ms; ambient loops
  slow (2–3s pulses, 14–32s drifts). Snappy where the user acts, slow where it's
  ambience.

## Patterns worth reusing

These shipped in the source product and generalize well:

- **Staggered section entrance.** A screen mounts and its direct children cascade
  in with increasing `animation-delay` (~0.06–0.08s steps, capped after ~6). Makes
  a page assemble itself rather than pop. (Original: the onboarding `.onb-step`.)
- **Scroll-reveal marketing pages.** Wrap sections in `<Reveal>` with a direction
  and a delay; the page comes alive as you scroll. The default for public/landing.
- **Directional step transitions.** In wizards/tours, the outgoing step slides one
  way and the incoming step slides in from the opposite side — gives a spatial
  sense of "next/back". Only transform+opacity.
- **Ephemeral toast on autosave.** A tiny fade-up toast (in ~1.5s and out) that
  confirms a background save without a blocking dialog.

## Don'ts

- No motion that runs forever in the user's face (except subtle ambient glow/drift).
- No easing zoo — reaching for a different curve per element reads as noise. One easing.
- No animating `display`, layout, or scroll position for decoration.
- Never ship an animation without its reduced-motion branch.
