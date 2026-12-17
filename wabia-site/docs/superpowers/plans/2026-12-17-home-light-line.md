# Home page light line Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One continuous line of blue light on the home page: a loading ring that becomes the logo, a glowing line drawn
down the page on scroll through each section's key element, sections that come into focus, and the process van back.

**Architecture:** Pure geometry and timing live in `src/beam.js` (unit-tested). `src/components/Beam.jsx` renders a
fixed overlay (SVG line, tip, ring) on the home page only; each frame it reads live anchor rects, maps the lagged scroll
to a point on the route and draws up to it. Held scenes expose their ScrollTriggers by id so anchors inside them get
scene-based timing. Focus arrivals replace the home page's fade-ups in `App.jsx` and `motion.js`.

**Tech Stack:** React 19, Vite 8, GSAP 3.15 (ScrollTrigger, SplitText), Lenis 1.3, node:test.

**Spec:** `docs/superpowers/specs/2026-12-17-home-light-line-design.md`

## Global Constraints

- Home page only (`document.body.dataset.page === 'home'`); `quote.html` and `sample.html` behave exactly as today.
- The logo file `/wabia-logo.png` is never redrawn or recoloured; the ring only lands on it.
- Arrivals: `cubic-bezier(0.23, 1, 0.32, 1)` (GSAP `expo.out` is acceptable), ~0.7 s, stagger 30–80 ms; ring flight
  `cubic-bezier(0.77, 0, 0.175, 1)`; no `ease-in`, no overshoot (`back`, `elastic`) anywhere new.
- Per frame only `transform`, `opacity` and the line's `d` change; blur ≤ 12px desktop, ≤ 6px below 1000px.
- Tip rides at 66% of the viewport height in normal flow; tip progress lags scroll like the scenes (scrub 0.5).
- The overlay never takes pointer events and sits under the header (header z-index 60).
- Reduced motion: no ring, the line fully drawn, nothing blurred or moving.
- Words, prices, links, section order, the quote form and the backend unchanged.

## Review Focus

1. Resizing across 1000px mid-page must swap routes cleanly (no stale path, line still starts at the logo) → Task 1
   adds a `resize.cjs` step.
2. Deep link `/#pricing` (or reload mid-page): no ring, and the line is already drawn down to the current screen →
   Task 2 test.
3. The overlay must never block clicks: `elementFromPoint` at a button centre returns the button → Task 1 test.
4. The line must never run across text at any scroll position, including inside held scenes → Task 1 "no text"
   sampling test, run at desktop and phone sizes.
5. Phones under load: scrolling must stay smooth with the line on → Task 5 frame-time check (4× CPU throttle).

Test suite: scratchpad `check.cjs` (modes desktop/phone/small/tablet/reduced/form/scenes/sample, plus `beam` added
here), `resize.cjs`, `review/contrast-audit.cjs`; run after `npm run build` against `npx vite preview --port 4173`.
Unit tests: `npm test`.

---

### Task 1: The line (engine, routes, lit elements)

**Files:**
- Create: `src/beam.js`, `src/beam.test.js`, `src/components/Beam.jsx`
- Modify: `src/App.jsx` (render `<Beam />` on home), `src/styles.css` (overlay, glow, `.is-lit`),
  `src/components/Hero.jsx`, `Work.jsx`, `Process.jsx`, `PlanScene.jsx` (ScrollTrigger ids)
- Test: `src/beam.test.js`, scratchpad `check.cjs` (new `beam` mode), `resize.cjs`

**Interfaces:**
- Produces (`src/beam.js`):
  - `progressAt(ats: number[], s: number) -> { k: number, f: number }`: `k` = last index with `ats[k] <= s` (−1 before
    the first), `f` ∈ [0, 1] along segment k→k+1 (0 when the two `at`s are equal).
  - `spreadAt(points: [x, y][], ats: number[], flow: boolean[]) -> number[]`: for a segment between two flow nodes with
    |dx| > |dy|, move `0.5·|dx|` of scroll from before to after it (half each side), then force non-decreasing.
  - `beamPath(points: [x, y][], pens: boolean[], k: number, f: number, r = 14) -> { d: string, tip: [x, y] | null }`:
    `pens[i]` draws segment i−1→i; pen-up segments become `M`; interior corners rounded with radius ≤ r; `tip` is null
    inside a pen-up segment.
- Produces (DOM): `.beam` overlay (fixed, `aria-hidden`, `pointer-events: none`, z-index 50) containing `svg` with
  `.beam__glow` and `.beam__core` paths and `.beam__tip`; key elements get class `is-lit` while the tip is past them.
- Produces (scene ids): ScrollTrigger `id`s `hero`, `work`, `process` (wide), `plan-hold`, `shop-hold`.
- Route order (both breakpoints): logo → hero phone → `.search` → Work `.concept__device` → process road (`.tl__steps`)
  → Launch card → `#pricing .ticket--featured` (via its stage) → `#shops .shop--popular` (via its stage) →
  `.footer__cta .btn` (end).

- [ ] **Step 1: Unit tests (RED)** in `src/beam.test.js`: `progressAt([0,100,100,300], 50)` → `{k:0,f:0.5}`;
  `progressAt(..., -5)` → `{k:-1,f:0}`; `progressAt(..., 100)` → `{k:2,f:0}`; `spreadAt` on a vertical-only route
  returns the input; on `[[0,0],[0,100],[400,100],[400,300]]` with flow ats `[0,100,100,300]` returns
  `[0,0,200,300]`-style values (the run gets 200 px, split 100/100) and is non-decreasing; `beamPath` with a pen-up
  middle segment contains an `M` at the element's far side and returns `tip: null` inside it; a right-angle corner
  produces a `Q` command.
- [ ] **Step 2:** `npm test` → FAIL (module missing).
- [ ] **Step 3: Browser tests (RED)** — new `beam` mode in `check.cjs`, desktop 1440×900 and phone 390×844, page opened
  with `sessionStorage['wabia:intro']='1'` preset (no ring): overlay exists on `/` and not on `/quote.html`; at scroll 0
  the core path is non-empty and the tip's y is within 66%·vh ± 60; scrolling down in 25 steps to the end, the drawn
  length never decreases and scrolling back up 3 steps decreases it; all 8 key elements carry `is-lit` at the end and
  none at scroll 0; at the end the tip lies inside `.footer__cta .btn`; at every step, sample the core path every 8px
  and assert no point falls inside a visible text element (`h1,h2,h3,p,li,a,button,label` with opacity > 0.1, rect
  shrunk 2px); `elementFromPoint` at the hero "Request a quote" centre returns the link. Reduced-motion run: path
  drawn to the final button at load. `resize.cjs`: 1440 → 800 → 1440 at mid-page keeps the path's first point at the
  logo (±12px) and passes the text sampling.
- [ ] **Step 4:** build, `node check.cjs beam` → FAIL.
- [ ] **Step 5: Implement** `src/beam.js`; `Beam.jsx` with the two routes (`(min-width: 1000px)` / narrower; gutter x =
  half the page gutter, 8px on phones), anchor `at` = doc y − 0.66·vh for flow nodes or
  `st.start + f·(st.end − st.start)` for scene nodes (`ScrollTrigger.getById`), recomputed on ScrollTrigger `refresh`;
  lagged scroll via a scrubbed proxy (`scrub: 0.5`); per-frame update on `gsap.ticker` with a per-frame rect cache;
  reduced motion draws everything (tip at the end). Tune anchors with screenshots until the text sampling passes.
- [ ] **Step 6:** `npm test`, build, `node check.cjs beam` → PASS; `node check.cjs all` still passes.
- [ ] **Step 7: Commit** `feat(wabia): one line of blue light down the home page`.

### Task 2: Loading ring becomes the logo

**Files:**
- Modify: `src/motion.js` (export `intro`), `src/components/Beam.jsx` (ring), `src/components/Hero.jsx` (entrance waits),
  `src/styles.css`
- Test: scratchpad `check.cjs` (`beam` mode)

**Interfaces:**
- Produces (`src/motion.js`): `intro: { plays: boolean, done: Promise<void> }`, where `plays` = home page && !reduced
  motion && `scrollY === 0` && no `location.hash` && no `sessionStorage['wabia:intro']`; `done` resolves when the
  logo is in place (immediately when `plays` is false). Beam sets the session key when the ring starts.
- Consumes: Task 1's tip progress (the ring's landing hands over to an intro offset that draws the line from the logo
  to its rest point).

- [ ] **Step 1: Tests (RED)** in `beam` mode, fresh context at 1440×900: `.beam__ring` visible by 300 ms; by 3 s the
  ring is gone, `.logo__mark` has opacity 1 and no blur, `#hero-title` has opacity 1, and the tip is at its rest point
  (66%·vh ± 60); reload in the same context: the ring never appears (sampled at 100 and 400 ms); fresh context on
  `/#pricing`: no ring and the tip within 66%·vh ± 60; reduced motion: no ring.
- [ ] **Step 2:** build, run → FAIL.
- [ ] **Step 3: Implement**: ring 0.8 s draw + spin at screen centre, then 0.6 s flight to the logo rect
  (`cubic-bezier(0.77,0,0.175,1)`), scaling to the logo's size; the logo comes in from `blur(8px)`/scale 0.9 to sharp
  over the last 0.35 s while the ring fades with blur; then the line draws from the logo to its rest point (~0.7 s,
  strong ease-out) and `intro.done` resolves. Hero headline, text and buttons stay hidden until `intro.done`.
- [ ] **Step 4:** build, run `beam` → PASS; `node check.cjs all` → PASS.
- [ ] **Step 5: Commit** `feat(wabia): the loading ring becomes the logo`.

### Task 3: Sections come into focus

**Files:**
- Modify: `src/App.jsx` (home reveal), `src/motion.js` (`riseTitle` on home), `src/components/Hero.jsx` (entrance),
  `src/styles.css`
- Test: scratchpad `check.cjs`

**Interfaces:**
- Consumes: `intro.done` (Task 2) for the hero entrance.
- Produces: on home, `[data-reveal]` blocks and `riseTitle` titles start `opacity 0, filter blur(12px) (6px narrow),
  scale 0.97` and settle to `opacity 1, filter none, scale 1` (0.7 s strong ease-out, blur clears 0.1 s behind the
  move); desktop titles split into chars that sharpen in sequence (stagger ≤ 0.03 s). Quote page keeps today's fade-up.

- [ ] **Step 1: Tests (RED)**: desktop and phone — `.pricing__title` before it is reached has opacity < 0.1 and a blur
  filter (≤ 12px desktop, ≤ 6px phone); after scrolling it to 50% and 1.5 s, it and every `[data-reveal]` block above
  the fold have opacity 1 and computed filter `none` or `blur(0px)`; on desktop the title holds > 5 char spans after the
  split; quote page `.quote__title` never has a blur filter; reduced run: no element on home has a blur filter at
  any time.
- [ ] **Step 2:** build, run → FAIL.
- [ ] **Step 3: Implement** in `App.jsx` (home branch of the batch reveal) and `motion.js` (`riseTitle` home variant,
  `SplitText` chars on desktop, words below 1000px); hero entrance uses the same focus settle after `intro.done`.
- [ ] **Step 4:** run desktop/phone/reduced/form → PASS.
- [ ] **Step 5: Commit** `feat(wabia): home sections come into focus as they arrive`.

### Task 4: The van is back

**Files:**
- Modify: `src/components/icons.jsx` (`Van`, restored from commit 5005fb4), `src/components/Process.jsx`,
  `src/styles.css`
- Test: scratchpad `check.cjs` (`scenes` and phone)

**Interfaces:**
- Consumes: the `process` ScrollTrigger id and the beam's road anchors (Task 1): on desktop the line runs along the
  road from the left gutter to the van, so the van carries the light.
- Produces: `.pboard__van` (van + `.pboard__day` counter showing the four step times) on both breakpoints.

- [ ] **Step 1: Tests (RED)** in `scenes`: at 1440×900 the van is visible during the process hold; its screen x moves
  < 2px between hold progress 0.2 and 0.8 while the strip moves > 200px; a wheel's transform changes; the counter
  reads "Day 1" at progress 0.05 and "Launch day" at 0.98; the beam tip is within 48px of the van's centre x at
  progress 0.5. At 390×844: the van's offset from the top of `.tl` grows as you scroll the timeline, and it stays
  visible. Reduced: the van is visible and still.
- [ ] **Step 2:** build, run → FAIL.
- [ ] **Step 3: Implement**: restore the `Van` drawing in the dark theme (blue body, white details); wide — van fixed at
  the active pin's x on the road, wheels spin and the van bobs while the strip moves, the counter rolls per step, the
  scene's own blue fill line hidden (the beam is the lit road); narrow — van rides down the line with the tip
  (`top 66%` → `bottom 66%` mapping, same as the beam).
- [ ] **Step 4:** run scenes/phone/reduced → PASS.
- [ ] **Step 5: Commit** `feat(wabia): the van drives the process road again`.

### Task 5: Verify and ship

- [ ] Step 1: `node check.cjs all` (incl. `beam`), `resize.cjs`, contrast audit (home desktop/phone): PASS.
- [ ] Step 2: `npm test`, ESLint, Prettier: clean.
- [ ] Step 3: Frame-time check: phone 390×844 with 4× CPU throttle, scripted scroll top → bottom; p90 frame time
  ≤ 34 ms with the line on.
- [ ] Step 4: Visual review of desktop and phone tours (plus the intro as a frame strip); screenshots for the owner.
- [ ] Step 5: Commit, push to `claude/blissful-cerf-ysrwq4`, `vercel deploy --prod --yes`, confirm via the Vercel API
  that wabia.co serves the new build.
