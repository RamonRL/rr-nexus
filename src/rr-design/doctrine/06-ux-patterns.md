# 06 · UX & product patterns

Beyond looks, these product-level patterns are part of the rr-design signature —
they make an app feel considered and alive. They're stack-flavored toward
Next.js App Router + a Postgres/Supabase backend (the original stack), but the
ideas port anywhere.

## The stack that fits this system

Not mandatory, but this is the proven pairing:

- **Next.js 15 (App Router)** + React 19 + TypeScript.
- **Tailwind v4** (CSS-based `@theme`, which is exactly how tokens ship here).
- **shadcn/Radix** primitives, **lucide-react** icons, **sonner** toasts.
- **Drizzle ORM + Postgres (Supabase)** for data; Supabase Auth (OAuth) + Realtime.
- **next-intl** for i18n; **Vitest** for pure-logic unit tests.
- Server Components by default; **Server Actions** in per-route `actions.ts` for mutations.

## Patterns worth carrying to every product

- **Live by default.** Where data changes, subscribe to realtime change events
  and `router.refresh()` — a tiny client component dropped into a server page
  makes it live with no bespoke diffing. Pair with `.live-glow` on the changing card.
- **Pure logic, separately tested.** Keep domain logic (scoring, ranking,
  eligibility, pricing…) as **pure functions** with no I/O, unit-tested
  exhaustively. The DB/persistence layer calls them. This kept the original
  correct through hundreds of iterations — replicate it.
- **Deadlines & state machines surfaced in the UI.** Anything time-gated
  (`waiting → open → closed`) gets a small banner + a countdown + a pending
  badge, computed once per navigation. Users always know what's open and until when.
- **Onboarding as a guided tour**, not a wall of text: stepped, staggered
  entrances, a friendly mascot/idle animation, directional transitions, an
  ephemeral autosave toast. First-run should feel like a product, not a form.
- **Admin is a first-class surface.** A separate shell with its own sidebar for
  content/results/config, every mutating action gated by a role guard and
  written to an audit log.
- **Idempotent writes.** Ledgers/side-effects keyed by a stable `(entity, source,
  key)` unique constraint so re-running is safe (delete-then-insert by scoped key).
- **PWA + installability.** Manifest, an `/install` page with platform-aware
  instructions, offline-friendly shell. Makes a web app feel native.
- **SEO/OG when public.** JSON-LD, per-page OG images, sitemap. A public product
  should look intentional to crawlers and link unfurls too.

## Content & tone

- Copy is human and specific, in the product's own voice — never the generic
  "Welcome to our platform!" register.
- Empty states, errors, and loading all get real copy and the texture treatment
  (see `03-depth-texture.md`) — the "boring" screens are where care shows most.
- Numbers get `.tabular`; times/dates are localized; labels are mono eyebrows.

## Accessibility baseline

- `prefers-reduced-motion` honored everywhere (see `04-motion.md`).
- Focus states are visible and use `ring-accent`.
- Contrast checked per skin (`02-color.md` checklist).
- Interactive elements have the right cursor (restored globally in `theme.css`)
  and real `aria-label`s on icon-only controls.
