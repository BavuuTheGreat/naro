# Naro — frontend design brief (from owner, 2026-12-11)

Filled-in values: PRODUCT NAME = "Naro". ONE-SENTENCE DESCRIPTION = "a data platform that turns
fragmented mining and export data into one live operational picture". ACCENT = copper `#D9822B`.
DOMAIN = Mongolian coal mining and export chain-of-custody (haul trucks, stockpiles, weighbridge
tickets, exchange lots, border crossings, customs, payments, mismatches). STACK = Next.js (App Router)
+ TypeScript + Tailwind CSS + shadcn/ui + Framer Motion; Recharts; MapLibre; react-three-fiber only if
needed.

---

You are a senior product designer and frontend engineer who has shipped interfaces for
serious enterprise AI and data companies (the visual league of Palantir, Scale AI,
Anduril, Linear, Vercel). Build the frontend for [PRODUCT NAME, e.g. "Toli by Naro"]:
[ONE-SENTENCE DESCRIPTION, e.g. "an AI data platform that turns fragmented mining
operations data into one live operational picture"].

Do NOT copy any real company's logo, name, wordmark, illustrations or exact layouts.
Capture the *feeling*: serious, precise, expensive, trustworthy, built for people
making high-stakes decisions.

## Pages to build
1. Marketing landing page
2. Product app: a main operations dashboard
[ADD/REMOVE PAGES]

## Design direction
- Mood: calm authority. Mission-critical software, not a playful SaaS toy.
  Restraint over decoration. Every element earns its place.
- Theme: dark-first. Background near-black (#0A0A0B to #111113), surfaces one step
  lighter, hairline borders (1px, white at 6–10% opacity). Optional light mode for
  marketing sections, pure white with black type.
- Color: almost monochrome. One accent color used sparingly for state and emphasis
  only: [ACCENT, e.g. a deep amber/copper #D9822B as a nod to mining, or electric
  blue]. Semantic colors (green/amber/red) only for real status.
- Typography:
  - Headlines: a tight, modern grotesk (Inter Display, Geist, or Söhne-like),
    large sizes with negative letter-spacing (-0.02em to -0.04em).
  - Labels/metadata: monospace (Geist Mono / JetBrains Mono), uppercase, small,
    letter-spaced (+0.08em). Use for section tags like "01 / ONTOLOGY",
    coordinates, IDs, timestamps.
  - Body: 15–16px, high contrast but not pure white (#EDEDED / #A1A1AA for muted).
- Shape: sharp or barely rounded corners (0–6px). No bubbly cards, no heavy shadows.
  Depth comes from borders, subtle inner glows and layering.
- Grid: strict 12-column grid, generous whitespace on marketing pages, dense
  information layout in the app. Visible structure is welcome: thin grid lines,
  crosshair corner marks, section dividers.

## Landing page structure
- Hero: one bold, short statement (max 8 words) + one sentence of support + two
  buttons (primary solid, secondary outline). Behind it, a slow-moving technical
  visual: an animated node graph / data network, a topographic or satellite-style map
  of Mongolia with glowing data points, or a wireframe 3D terrain. Subtle, not flashy.
- Trust strip: "Built for" + placeholder partner names in muted monospace.
- Capabilities: 3–4 sections, each with a numbered mono label, a strong headline,
  short copy, and a realistic product screenshot/mock built in code (not stock art).
- "How it works": a clean diagram: Data sources → Ontology/Integration → AI models →
  Decisions. Animated connecting lines on scroll.
- Metrics band: 3–4 large numbers with mono captions.
- Closing CTA + minimal footer with mono small print.

## App dashboard
- Left sidebar (collapsible, icon + label), top command bar with ⌘K search.
- Dense panels: live map with assets, KPI tiles with sparklines, alerts feed with
  severity, data table with sortable columns, and an AI assistant panel that shows
  reasoning steps and cites data sources.
- Realistic mock data for [DOMAIN, e.g. open-pit mining: haul trucks, excavators,
  ore grade, downtime, fuel, safety incidents].
- Everything readable at a glance: clear hierarchy, aligned numbers (tabular figures),
  no chart junk.

## Motion
- Purposeful and quiet: 150–250ms ease-out transitions, fade + slight translate on
  scroll reveal, staggered entrance for grids, hover states that brighten borders.
- One "wow" moment max (the hero visual). Respect prefers-reduced-motion.

## Tech
- [STACK, e.g. Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui +
  Framer Motion; charts with Recharts or visx; map with MapLibre; 3D with
  react-three-fiber if needed].
- Componentized, typed, design tokens defined once (colors, spacing, radii, fonts)
  as CSS variables / Tailwind theme.
- Fully responsive; accessible (WCAG AA contrast, keyboard navigation, focus rings).

## Avoid
- Generic AI-startup look: purple-to-blue gradients, glassmorphism everywhere,
  floating 3D blobs, emoji, rounded-2xl cards with drop shadows, stock photos,
  "Revolutionize your workflow" copy.
- More than one accent color. Centered-everything layouts.
