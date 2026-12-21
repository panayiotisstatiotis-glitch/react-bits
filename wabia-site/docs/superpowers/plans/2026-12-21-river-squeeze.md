# River squeeze Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The half-screen river narrows into each key element it reaches, passes behind it and opens back out, and its strands weave across it so the blues mix.

**Architecture:** beam.js gains pure geometry: the pull and narrowing at a row (`squeeze`), the slant factor that keeps the width across a slanting river (`slant`), a closed band between two banks (`band`) and the strands' weave (`weave`). Beam.jsx keeps the meander and the strands' base lines per layout; each frame it reads the key elements' live boxes, and only when they or the 240 px cut change it rebuilds the stretch near the screen: the mist, bed and core as filled bands, the strands as dashed lines anchored on whole dash periods above every narrowing.

**Tech Stack:** React 19, GSAP ScrollTrigger, SVG, node:test, Playwright suite (scratchpad `check.cjs`, run by `river-verify.sh`).

**Spec:** docs/superpowers/specs/2026-12-21-river-squeeze-design.md

## Global Constraints

- Home page only; the quote and sample pages unchanged. Never block taps, never trap scroll, never disable zoom.
- Key elements, in page order: `.hero__phone`, `.search`, `.concept__device .phone` (one group), the van (wide ≥ 1000 px: `.van`; narrow: x of `.van`, y of `.tl__steps`), `#pricing .ticket--featured`, `#shops .shop--popular`, `.footer__cta .btn`.
- In an element's rows: centre = its centre, half-width = min(half the band, 0.9 × its half-width); it counts as much as it shows (opacity; a group counts min(1, sum of its opacities)).
- Away from every element the river is exactly as now: half the window wide, same meander, flow, opening, pour, glow, lit elements, copies, reduced motion, rest after 3 s.
- Strand dash patterns each sum to 240 px. Light panels: every river colour at least 4.5:1 against black.
- Push only to claude/blissful-cerf-ysrwq4; deploy only after the owner says yes.

## Review Focus

1. A held scene scrolled fast (hero, Work, Process, prices): the panel copies must take the same shape as the main river in the same frame.
2. A key element fading (Work phone swap, plan swaps): the river must open and close gradually, never snap.
3. Resizing across 1000 px: the van's narrowing must switch between the van and the road.
4. Streaks under a narrowing above the screen: they must not jump when the 240 px cut moves.
5. Short and very wide windows (1100×800, 1920×1080): the banks must never cross or jump.

---

### Task 1: Squeeze and weave geometry

**Files:** Modify `src/beam.js`, `src/beam.test.js`

**Interfaces — Produces:**
- `swing(w, vh) → number`: the meander's wavelength, max(1.8w, 1.25vh); `meander` uses it.
- `reachFor(pull, vh) → number`: how far above and below an element the pull eases in, min(max(1.2 × pull, 0.45 vh), vh). The narrowing eases over 1.3 × that.
- `squeeze(x0, hw, y, gorges) → [x, h]`: the river at page row y. `gorges`: `{ top, bottom, cx, half, s, reach }[]` in page px, applied in order: d = distance from y to [top, bottom]; x += s · ease(1 − d/reach) · (cx − x); h += s · ease(1 − d/(1.3 reach)) · (min(hw, 0.9 half) − h); ease = smootherstep clamped to [0, 1].
- `slant(xs, i, step) → number`: √(1 + slope²) at point i of a column of x's `step` apart (central difference, one-sided at the ends).
- `band(lefts, rights, ys, round) → string`: `M` left bank down, right bank back up, `Z`; with `round`, the last row closes in a half circle (`A r r 0 0 0`); '' under two rows. Numbers to 0.1 like the other paths.
- `weave(y, j, wave) → number`: strand j's share of its room across the river at page row y, 0.85 · sin(2πy/(f_j · wave) + 2.4j), f = [0.62, 0.47, 0.55, 0.38, 0.5, 0.33, 0.43].
- `shifted` and its test go (unused).

- [ ] **Step 1: Failing tests:** `swing is max(1.8w, 1.25vh)` (390×844 → 1055, 1440×900 → 2592); `reachFor` (0, 900 → 405; 500, 900 → 600; 2000, 900 → 900); `squeeze puts the river on the element's centre at its narrow width in its rows` (x0 300, hw 360, gorge {top 1000, bottom 1040, cx 720, half 36, s 1, reach 600}: y 1020 → [720, 32.4]); `an element wider than the river only moves it` (half 400 → h 360); `squeeze leaves the river alone away from elements and when they do not show` (d ≥ 1.3 reach, or s 0 → [x0, hw]); `half shown, half pulled` (s 0.5 at y 1020 → [510, 196.2]); `squeeze eases in with no kink` (rows 1 px apart from top − 800 to bottom + 800: |Δx| ≤ 1.875 · 420/600 + 1e-9, |Δh| ≤ 1.875 · 327.6/780 + 1e-9); `it narrows before it pulls` (y = top − 600 → x = x0, h < hw); `slant` (a vertical column → 1, x = y → √2 at an end and in the middle); `band` (`band([0, 0], [10, 10], [0, 5], false)` = 'M0 0L0 5L10 5L10 0Z'; round → 'M0 0L0 5A5 5 0 0 0 10 5L10 0Z'; one row → ''); `weave stays within 0.85 and every strand crosses to the other bank and over every other strand` (y 0..3 waves, step 6, wave 2592 and 1055: |weave| ≤ 0.85; each strand changes sign; each pair's difference changes sign).
- [ ] **Step 2:** `npm test` → the new tests FAIL (not exported).
- [ ] **Step 3:** Implement in `src/beam.js`; `meander` uses `swing`; drop `shifted` and its test.
- [ ] **Step 4:** `npm test` → all pass.
- [ ] **Step 5:** Commit.

### Task 2: The river narrows and mixes

**Files:** Modify `src/components/Beam.jsx`, `src/styles.css`; scratchpad `check.cjs` (beam, under, intro helpers).

**Interfaces — Consumes:** Task 1's `meander`, `swing`, `lengths`, `sliceFrom`, `reachFor`, `squeeze`, `slant`, `band`, `weave`.
**Produces (for the checks):** as now (`.beam` `data-y`, `.beam__flow` in page coordinates, `.beam__mist`/`__bed`/`__core`, seven `.beam__strand--N`, `.is-lit`); mist, bed and core are now filled bands (`fill`, `fill-opacity`), 1.28 ×, 1 × and 0.6 × the half-width across the river.

- [ ] **Step 1: Failing checks** (`check.cjs`). Read the band from the bed's outline (its M/L/A points through the CTM): span at a screen row, centre, width across (span ÷ slant). Free screen = no key element showing within 1.5 screen heights. Beam: at the top it fills the screen and starts on the left with the logo inside it; on every free screen down the page the width is half the window (±3 %), the mist's span wider and the core's narrower (at least two free screens found); every key element, while fully shown with its middle row on screen, has the river's span inside it (±1 px) and its centre within 2 px of the element's centre, and every element is checked at least once; on phones along the steps the span lies inside the van's x-range and the van's centre inside the span; the banks never cross and move under 40 px between rows 6 px apart (every step, plus at 1100×800 and 1920×1080 through the held scenes); the strands stay inside the band; they cross one another (at least 3 order swaps on a free screen) and each is seen on both sides of the centre down the page; the drawn stretch starts where the river is full width (anchoring above every narrowing); at the Process hold the sheet copy's bed has the main bed's path; after resizing 1440 → 800 the river runs down the road on the steps, and back at 1440 it narrows into the van; it moves exactly with the page on a free screen; lit, flow, 30/60 updates, rest/wake, glow, reduced motion, quote page as now; the drawn stretch spans under 5 screens. Under: `wordOver` places the word on the band's centre; the light-panel contrast reads fills for mist, bed and core. Remove the stroke-width, `shapeOf` and `bandOf` checks.
- [ ] **Step 2:** `bash river-verify.sh beam` (then `under`) on the current river → the new checks FAIL.
- [ ] **Step 3:** Beam.jsx: per layout, the meander's x's and slants, the strands' base lines (x0 + weave · (hw − w/2 − 1) · slant) and lengths, the key-element groups (van or road by `(min-width: 1000px)`); per frame, the groups' boxes in page px with `reachFor(|cx − x0 at their middle row|, vh)`, the elements whose 1.3 × reach overlaps the cut, the window extended above them plus one dash period, a key of the cut and the boxes (0.5 px, opacity 0.01); on a new key: `squeeze` per row, `slant`, the three bands (`round` while pouring) and the strands (`sliceFrom` with the base lengths), set on the river and its copies. CSS: mist, bed and core as fills (light panels too); strands keep their colours, see-through enough to blend.
- [ ] **Step 4:** `bash river-verify.sh beam`, `under`, `intro`, `scenes`, `focus` → all pass; `npm test` passes.
- [ ] **Step 5:** Commit.

### Task 3: Verify, cost, videos

- [ ] `bash river-verify.sh all` → all pass.
- [ ] Phone cost against the live river (`beam/frames.cjs` CPU × 4 at dpr 1 and 3, `beam/idle.cjs`): scroll p90 ≤ 34 ms; if it stutters more than the live river, five strands on phones and re-run.
- [ ] Desktop and phone videos (`beam/capture.cjs` + ffmpeg), looked at frame by frame, sent to the owner.
- [ ] Self-review of the branch, push, ask before deploying.
