# Winding River Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The home page river flows under the letters, winds in wide bends and meanders, and is 48px / 18px wide.

**Architecture:** A pure `riverTo` in `beam.js` turns the route's anchors into a dense winding line cut at the front;
`Beam.jsx` draws it with the existing `beamPath` (no corner rounding) into the main layer, now under the page, and into
copies hosted inside the hero screen, hero paper and Process sheet.

**Tech Stack:** React 19, GSAP ScrollTrigger, SVG, node:test, Playwright checks (`check.cjs` in the scratchpad).

**Spec:** `docs/superpowers/specs/2026-12-18-winding-river-design.md`

## Global Constraints

- Home page only; the quote and sample pages look the same as before.
- Letters, phones, cards and buttons paint above the river everywhere it flows; the header stays above it.
- Reduced motion: river fully drawn, no flow, no opening.
- Phones: flow stepped at 30 updates a second (unchanged).
- No new dependencies.
- Phone at CPU ×4: p90 frame time ≤ 34 ms.

## Review Focus

- Windows 1000–1200 and above 1440 wide (1515, 1920): lanes in the page margin, letters on top.
- The hero zoom: the river stays continuous as the screen shrinks into the phone and the paper fades in, and never
  shows inside the phone.
- The Process sheet growing: light river only on the sheet, deep river outside it, never both at once.
- Resizing across 1000px: widths, swing and layers follow the route switch.
- Short jogs (the logo, phones): no bend tighter than the band's half-width, so strands never loop.

---

### Task 1: Winding geometry

**Files:** Modify `src/beam.js`; Test `src/beam.test.js`

**Interfaces:**
- Produces: `riverTo(points, k, f, { r, wave, amp, straight = [], w = Infinity, step = 6 }) → [x, y][]`: the dense
  line from the first point to the front. `points[i]` anchors; `straight[i]` true keeps the run from `i` to `i + 1`
  straight; vertical runs swing toward the window centre (`w` = window width), horizontal runs swing up. The front
  is at fraction `f` between where anchors `k` and `k + 1` sit on the line (a bend's middle; the ends for the first
  and last). `k < 0` → `[]`.
- Produces: `beamPath(..., { r: 0 })` draws straight pieces only.

- [ ] Write failing tests: a right-angle route bends over the full radius whatever the front's position (the line
  before the front is the same for f = 0.2 and f = 0.9); a 2000px vertical run with amp 56, wave 560 swings 50–60px
  inward, toward the window centre, and is within 1px of the lane at both ends; `straight` keeps the run on its axis;
  no turn between neighbouring samples exceeds 6px ÷ the radius; the front with amp 0 sits at the given fraction of
  the run; `beamPath` with r 0 emits no `Q`.
- [ ] Run `npm test` → the new tests fail (`riverTo` not exported).
- [ ] Implement: quadratic bends through each corner (radius `min(r, lin/2, lout/2)`), sampled every `step`; on runs
  longer than `wave` between bends, offset `amp × (1 − cos(2πt/wave)) / 2`, eased back to 0 over the last half-wave;
  cut at the front by arc length.
- [ ] Run `npm test` → all pass. Commit.

### Task 2: Under the letters

**Files:** Modify `src/components/Beam.jsx`, `src/components/Hero.jsx`, `src/components/Process.jsx`, `src/styles.css`;
Test `check.cjs`

**Interfaces:** Consumes nothing new. Hosts: `<svg class="beam-layer beam-layer--dark|--light" aria-hidden>`; Beam
clones the river group into each and writes the same paths, shifted by the host's position.

- [ ] Write failing checks: a word placed across the river keeps its own colour (≥ 90% of its ink pixels) on the
  black page, the hero screen, the hero paper and the Process sheet; the river shows in each of those places
  (pixels in the band differ from the river hidden); every light-layer stroke is ≥ 4.5:1 against black; the hero
  phone hides the river; the quote and sample pages look unchanged.
- [ ] Run `check.cjs beam` → the new checks fail.
- [ ] Implement: `.beam` z-index −1; home body without its own background; hosts in the hero screen and paper and
  after the Process sheet (z-index −1, inset 0); Beam clones, updates hosts on screen, clips the Process host to the
  sheet, empties and pauses hosts off screen; light colours in CSS.
- [ ] Run `check.cjs all` → all pass. Commit.

### Task 3: Winding and wider

**Files:** Modify `src/components/Beam.jsx`, `src/styles.css`; Test `check.cjs`

**Interfaces:** Consumes `riverTo` (Task 1). Nodes gain `straight`; lanes become `gutter / 2` from each edge.

- [ ] Write failing checks: bed 48 wide / 18 narrow with strands inside it; no bend tighter than the band's
  half-width; no straight stretch over 300px except the Process road; the road under the van is straight; at 1515 and
  1920 wide the river's lane is within the page margin; replace "the line never crosses text" with Task 2's
  letters-on-top check (ruling).
- [ ] Run `check.cjs beam` → the new checks fail.
- [ ] Implement: frame builds anchors to `k + 2`, calls `riverTo`, trims points well above the screen, draws with
  `beamPath(..., { r: 0 })`; road nodes `straight`; widths and strand sizes scaled in CSS.
- [ ] Run `check.cjs all` → all pass. Commit.

### Task 4: Cost and preview

- [ ] `beam/frames.cjs` (phone, CPU ×4): p90 ≤ 34 ms; `beam/idle.cjs`: report against the live river.
- [ ] Record desktop and phone videos; send them; deploy only after the owner says yes.
