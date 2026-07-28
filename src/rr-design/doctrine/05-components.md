# 05 · Components — composition patterns

rr-design is not a component library you install; it's a set of **composition
patterns** you rebuild on top of primitives. The primitives are standard
shadcn-style Radix components restyled with the tokens; the *patterns* are what
make a screen feel like ours.

## Primitives (the base kit)

Scaffold these with [shadcn/ui](https://ui.shadcn.com) (Radix under the hood),
then restyle to tokens (they'll use `bg-surface`, `border-border`,
`text-foreground`, `ring-accent`, etc. instead of shadcn's default vars):

`button`, `card`, `badge`, `input`, `textarea`, `label`, `select`,
`checkbox`, `radio-group`, `switch`, `dialog`, `sheet`, `popover`,
`dropdown-menu`, `tooltip`, `tabs`, `table`, `avatar`, `separator`,
`skeleton`, `scroll-area`, and a toast (`sonner`).

Restyling rules:
- Replace shadcn's `--background/--foreground/--primary/...` with our token
  names, or alias them in the theme. Keep radii on our scale.
- Buttons: primary = `bg-primary text-primary-foreground`; ghost/outline use
  `border-border` + `hover:border-accent/50`. Focus ring is always `ring-accent`.
- Inputs: `bg-surface` (or `surface-2`), `border-border`, focus `border-accent`
  + subtle ring. Never a flat white box on a flat bg.

## Signature patterns (rebuild these — they carry the brand)

### PageHeader
Every top-level page opens with: a **mono eyebrow**, a **display title**, and an
optional editorial description + right-aligned actions. Reference:
`../components/PageHeader.tsx`.

```
eyebrow (mono, uppercase, wide-tracked, accent or muted)
TITLE (font-display, large)
description (font-editorial, muted)                    [actions →]
```

### Card with header code + status
Cards lead with a mono header row: a **code/label** on the left, a **status
mark** on the right (e.g. `LIVE` in accent, a check in success). Body uses
surface-2 for the header strip, surface for the body, a dashed divider between
paired rows. This "boxscore card" look recurs across the whole system.

### EmptyState
Never a bare "No data." An icon in a tinted square, a display/short title, an
editorial one-liner, and (often) a CTA — over a `.dot-grid` or `.spotlight`
backdrop so even "empty" looks designed. Reference: `../components/EmptyState.tsx`.

### Eyebrow + rule
A mono label next to a 1px accent line (`<span className="h-px w-4 bg-accent" />`).
Used as column headers, section kickers, legend items.

### Stat / scoreboard number
A big `.font-display .tabular` number with a small mono label above or below.
For counts, scores, rankings, timers. Let the number be genuinely large.

### Segmented tabs / sub-nav
A row of pill/underline tabs in `font-mono` uppercase for switching views within
a page (e.g. sub-sections of a detail page). Active = accent; rest = muted.

### Banner / callout
A bordered strip (`border-accent/40`, `bg` = accent mixed ~8% into surface) with
a mono kicker + short message, optionally a countdown or action. For deadlines,
announcements, "reopened", status changes. Discreet, not a full-width shout.

### Connector tree (when you have brackets/flows/hierarchies)
Pure-CSS connectors join sibling cards with a `]` and stub a `—` before the
parent (`.bracket-pair` / `.bracket-incoming` in the source; a `--bracket-gap`
var tunes spacing). Generalizable to any tournament/flow/org tree. Mobile:
unfold a wide tree into one left→right horizontally-scrollable column.

## Layout shell

- **App shell**: a collapsible left sidebar (desktop) + a bottom nav (mobile),
  with a top header. Content is a centered column with generous max-width.
- **Public/marketing shell**: a slim header, scroll-reveal sections, a real
  footer (not a generic social row).
- Sidebar scrollbars are invisible until hover, then fade in accent
  (`.sidebar-scroll-hover` pattern) — a small polish that signals care.

## The `cn` helper

Every component merges classes with `cn()` (clsx + tailwind-merge). Reference:
`../components/cn.ts`. Assume it exists in any rr-design project.
