# Apple-style redesign (dark) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Wabia site Apple's calm, professional look and motion on a mostly black page, without changing its
words, prices, form or structure.

**Architecture:** Restyle in place. Type tokens switch to the system font; props are deleted (components, their CSS,
their check-suite expectations); cards, buttons and nav are restyled in `src/styles.css`; scene timelines in the
section components lose tilts, stamps and overshoot.

**Tech Stack:** React 19, Vite 8, GSAP 3.15 (ScrollTrigger, SplitText), Lenis 1.3.

**Spec:** `docs/superpowers/specs/2026-12-17-apple-style-redesign-design.md`

## Global Constraints

- Font stack, exactly: `-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'SF Pro Display', 'Helvetica Neue', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`. No `font-stretch` other than `100%` anywhere (Safari maps it to SF Pro Expanded/Condensed).
- Dark cards `#1d1d1f`, radius 28px; featured card: 2px Apple-blue ring and a small blue label with the existing words ("Most picked", "Most popular").
- Headlines weight 600, letter-spacing about -0.015em, sentence case. Body 17px/1.47.
- No `back.out` or other overshoot eases; no rotation/skew in any scroll scene.
- Words, prices, form fields/validation, backend and section order unchanged.
- Reduced motion: static page, everything visible. No scroll locking or wheel hijacking.
- Contrast: all text at least 4.5:1 (3:1 for 24px+ or 19px bold).

## Review Focus

1. The concept mock-ups and sample site were sized for Anybody: text may overflow or wrap badly in the new font → Task 4 visual check of the three phones and `sample.html` at 390px and 1440px.
2. Held price scene: only the card on show takes clicks, and tabbing into a card jumps to the comparison → Task 6 keeps the `scenes` checks.
3. Reduced motion: removed elements must not leave start states (opacity 0) behind on what remains → Task 8 `reduced` mode asserts every card, step and title is visible.
4. Grey text on `#1d1d1f` cards and blue labels must pass contrast → Task 6 asserts ratios in `check.cjs`.
5. Leftover `font-stretch` → Task 1 grep returns nothing.

Verification lives in the scratchpad suite (`check.cjs` modes desktop/phone/small/tablet/reduced/form/scenes/sample,
`resize.cjs`, `review/contrast-audit.cjs`), run against `npx vite preview --port 4173` after `npm run build`.

---

### Task 1: Type, tokens, buttons, header

**Files:** Modify `src/styles.css` (top through the header section), `src/components/Header.jsx`, `src/main.jsx`,
`src/sample.jsx`, `src/motion.js`, `package.json`; test `check.cjs`.

**Produces:** tokens `--font` (stack above), `--surface: #1d1d1f`, `--surface-2: #2d2d2f`; `riseTitle(selector, start)`
(whole title fades up 40px, `power3.out`, 1.1s, once).

- [ ] Step 1: In `check.cjs` (all modes) assert `getComputedStyle(document.body).fontFamily` starts with `-apple-system`, no `.header__where` / `.header__progress`, and no stylesheet request to a fontsource file. Run desktop mode: FAIL.
- [ ] Step 2: Implement: tokens; `.mono`/`.eyebrow` become sans, sentence case (eyebrow: 17px/600, `--accent-bright`, no marker); buttons as Apple pills (17px/400, primary blue fill, ghost = 1px blue outline + blue text); nav 14px sans; phone menu links 28px/600; remove Magnet, `header__where`, `header__progress`; drop both `@fontsource-variable` imports and dependencies; simplify `riseTitle` and its four call sites.
- [ ] Step 3: `grep -rn "font-stretch" src` shows only `100%` or nothing. Build, run desktop + phone: PASS.
- [ ] Step 4: Commit.

### Task 2: Remove the props

**Files:** Modify `src/App.jsx`, `src/components/Footer.jsx`, `src/styles.css`; delete `src/bits/*` (ClickSpark, TargetCursor(.css), Magnet, TextPressure, SpotlightCard(.css)), `src/components/Ruler.jsx`, `src/components/Tapes.jsx`.

- [ ] Step 1: `check.cjs`: assert no `.ruler`, `.tapes`, `.target-cursor`, `.footer__mark`, and no ClickSpark canvas. FAIL.
- [ ] Step 2: Remove them and their CSS (ruler, hazard tapes, target cursor, footer mark). Footer keeps the CTA, about text, links and legal line, restyled small and grey.
- [ ] Step 3: Build, desktop + phone: PASS. Commit.

### Task 3: Hero

**Files:** `src/components/Hero.jsx`, hero CSS.

- [ ] Step 1: `check.cjs`: `.hero__title` is one element at one font size, text "Websites and online shops for businesses everywhere." with `everywhere.` in `--accent-bright`; no `.hero__line`, `.hero__meta`, `.hero__foot`, `.hero__dim`, `.hero__caption .mono`. FAIL.
- [ ] Step 2: Drop the line-fitting layout (keep the phone sizing `--pw/--ph/--cx/--cy`); headline clamp(44px, 7vw, 96px); entrance fades up title, sub and buttons (`power3.out`, no SplitText); scroll scene unchanged in shape, minus dimension lines and figure captions; notification pings `power3.out`.
- [ ] Step 3: Build, desktop + phone + reduced: PASS. Commit.

### Task 4: Statement and Work

**Files:** `src/components/Statement.jsx`, `src/components/Work.jsx`, their CSS, `src/components/concepts.css` (font fixes only).

- [ ] Step 1: Statement: words go from opacity 0.25 to 1 as you read (no rise); `.mark` is `--accent-bright` text, no highlighter; search card on `--surface`, 28px radius; badge without overshoot.
- [ ] Step 2: Work: concept count, call-outs and the "fictional business" note as plain small sans labels (no rotation, no stamp look).
- [ ] Step 3: Look at the three phones and `sample.html` at 390px and 1440px (Review Focus 1); fix any overflow in `concepts.css`.
- [ ] Step 4: Build, desktop + phone + sample: PASS. Commit.

### Task 5: Process

**Files:** `src/components/Process.jsx`, process CSS, `src/components/icons.jsx` (drop `Van` if unused); `check.cjs`.

- [ ] Step 1: `check.cjs`: replace van/stamp/day-counter checks with: wide held stage still sticks; four `.tl__card` visible at the end of the scene; no `.van`, `.tl__stamp`, `.tl__live`, `.pboard__day`. FAIL.
- [ ] Step 2: Wide: stage holds, strip slides step to step, the current card lights up (others at 0.4 opacity), a thin blue line fills. Narrow: cards rise in as they arrive, line fills down. Cards white on the off-white sheet, 28px radius; step label "Step 01 · Day 1" small grey.
- [ ] Step 3: Build, desktop + phone + reduced: PASS. Commit.

### Task 6: Price cards (websites and shops)

**Files:** `src/components/PlanScene.jsx`, `src/components/Pricing.jsx`, `src/components/Shops.jsx`, ticket/shop CSS; `check.cjs`.

- [ ] Step 1: `check.cjs`: cards `#1d1d1f` with 28px radius; featured ring present; label text "Most picked" / "Most popular"; no `.ticket__barcode`, `.ticket__stamp`, `.ticket__sweep`, `.ticket__tape`, `.pricing__band`, `.pricing__solo`; contrast of grey text and blue label on the card ≥ 4.5. Prices still roll to 249/459/889 and 1,199/1,949/2,959. FAIL.
- [ ] Step 2: Cards become plain `div`s (`role="group"`, `aria-labelledby`); buttons `btn--accent`; scene keeps hold (one card at a time, then all three) and deal-in, using y/scale/opacity only, `power2` eases; features fade in; counter label stays.
- [ ] Step 3: Build, desktop + tablet + scenes + resize: PASS. Commit.

### Task 7: Quote page

**Files:** `src/components/Quote.jsx`, quote CSS; `check.cjs`.

- [ ] Step 1: `check.cjs` form mode: no `.field__n`, `.order__head`, `.field__line`, `.form-done__stamp`; focused input shows a blue ring. FAIL.
- [ ] Step 2: Order sheet as an off-white 28px card that fades up (no tilt); inputs 12px radius with blue focus ring; chips stay pills (checked = blue); success shows the heading without a stamp; remove Magnet.
- [ ] Step 3: Build, form + phone: PASS. Commit.

### Task 8: Verify and ship

- [ ] Step 1: All `check.cjs` modes, `resize.cjs`, contrast audit (home desktop/phone, quote, sample): PASS. Reduced mode: every card, step and title visible.
- [ ] Step 2: `npm test`, ESLint, Prettier: clean.
- [ ] Step 3: Visual review of desktop and phone tours; screenshots for the owner.
- [ ] Step 4: Commit, push to `claude/blissful-cerf-ysrwq4`, `vercel deploy --prod --yes`, confirm via the Vercel API that wabia.co serves the new build.
