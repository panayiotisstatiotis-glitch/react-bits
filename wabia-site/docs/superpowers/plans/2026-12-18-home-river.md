# Home River Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the home page's thin light line into a flowing river of blues.

**Architecture:** `beamPath` (src/beam.js) learns to shift the line sideways and to draw it from the front back. Beam.jsx
draws a mist, a bed, a hot front and five strands on the same route; CSS dashes the strands and flows them.

**Tech Stack:** React 19, GSAP ScrollTrigger (route timing), SVG, CSS animations; node:test (unit), Playwright
check.cjs in the scratchpad (browser).

**Spec:** docs/superpowers/specs/2026-12-18-home-river-design.md

## Global Constraints

- Band: bed stroke 20px at 1000px wide and up, 8px below. Never covers text (checked at the band's edges).
- Strands flow toward the front with the page still; with reduced motion nothing moves and every strand is drawn.
- Keep: the opening ring, the route, the lit elements, the van, the mask holes, the 3 s rest gate.
- No new dependencies.

## Review Focus

- Resizing across 1000px: band width and strand offsets must follow the route switch (offsets read from the bed's
  width at each rebuild).
- Corners: shifted strands must stay inside the band through right-angle turns (miter offset, no crossing).
- Browsers without registered-property support: the flow uses a plain `stroke-dashoffset` keyframe, so no @property.
- A slow phone: the constant flow must keep p90 frame time ≤ 34 ms (CPU ×4) and report its idle cost.
- Scrolling up: strands are anchored at the front, so they retreat with it instead of sliding.

---

### Task 1: Sideways and backwards paths

**Files:** Modify `src/beam.js`; Test `src/beam.test.js`

**Interfaces:** Produces `beamPath(points, k, f, { r, hot, shift = 0, reverse = false })` → `{ d, tip, tail }`.
`shift` moves the drawn polyline (after the cut at the tip) sideways by `shift` px to the right of the direction of
travel, mitred at corners; `reverse` writes `d` from the tip back to the start (same curves). `tail` stays forward.

- [ ] Write tests: `beamPath can draw the line from the tip back to the start` (points `[[0,0],[0,100],[100,100]]`,
  k 1, f 0.5 → `M50 100L14 100Q0 100 0 86L0 0`); `beamPath shifts the line sideways, mitred at corners` (same points,
  k 2, shift 4 → `M-4 0L-4 90Q-4 104 10 104L100 104`).
- [ ] Run `npm test` → the two new tests fail.
- [ ] Implement both options in `beamPath`.
- [ ] Run `npm test` → all pass. Commit.

### Task 2: The river

**Files:** Modify `src/components/Beam.jsx`, `src/styles.css`; Test `$SP/check.cjs` (beam mode).

**Interfaces:** Consumes Task 1. Layers in the masked group, in order: `.beam__mist`, `.beam__bed`, `.beam__hot`,
`.beam__strand.beam__strand--1..5` (`data-o` = sideways offset as a fraction of the bed's half-width:
-0.55, 0.5, -0.15, 0.2, 0), `.beam__tip > .beam__head`. Checks read `.beam__bed` as the river's centre line.

- [ ] Write checks (desktop and phone): bed ≈ 20 / 8 px, mist wider; ≥ 4 strands, all blue (hue 195–235°), from dark
  (lightness < 50%) to ice (> 80%); after 4 s of stillness every strand still moves, toward the front; the band's edges
  never cross text (sample the bed every 8px, test centre and ± half-width along the normal); reduced motion: strands
  drawn, no animations, offsets constant.
- [ ] Run `node check.cjs beam` → the new checks fail.
- [ ] Build the layers, strand paths (shift × half-width, reverse) and the CSS (widths, colours, dashes, flow keyframe
  `to { stroke-dashoffset: 240px }`, periods dividing 240, speeds 70–210 px/s; head scale 0.5 below 1000px).
- [ ] Run `node check.cjs beam` and `node check.cjs all` → pass. Commit.

### Task 3: Cost and preview

- [ ] Run `beam/frames.cjs` (phone, CPU ×4) → p90 ≤ 34 ms; `beam/idle.cjs` → report busy ms/s against before.
  If heavy, slow or step the flow on phones and re-measure.
- [ ] Record a short video (desktop and phone) of the river flowing, scrolling and standing still; send it to the
  owner before deploying.
