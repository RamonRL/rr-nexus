# components/

Reference implementations of the **signature** rr-design patterns — the pieces
that carry the brand and that you'd otherwise reinvent inconsistently. They are
dependency-light (React + Tailwind + `cn`), domain-agnostic, and copy-paste
ready.

| File | What it is |
|------|-----------|
| `cn.ts` | class-merge helper (clsx + tailwind-merge). Everything uses it. |
| `Reveal.tsx` | scroll-triggered entrance via the `.reveal` utilities. |
| `PageHeader.tsx` | mono eyebrow → display title → editorial desc + actions. |
| `EmptyState.tsx` | designed empty state over a textured backdrop. |

These are **not** the whole UI kit. The base primitives (button, card, badge,
dialog, input, tabs, table, …) should be scaffolded with
[shadcn/ui](https://ui.shadcn.com) and restyled to the tokens — see
`../doctrine/05-components.md` for the list and the restyling rules, plus the
other composition patterns (boxscore card, banner, segmented sub-nav, connector
tree, app shell) described there but not yet extracted to code.

Rule of thumb: **primitives from shadcn (restyled), patterns from the doctrine.**
