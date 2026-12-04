# Site B: Mediterranean Daylight Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild site B as a bright Mediterranean design, completely different from site A. It uses the same shop facts and real photos, and keeps the cinematic footer.

**Architecture:**
- B gets its own root layout at `app/b/[locale]/` (renamed from `app/footer/`), with Tailwind (reset included) and Manrope.
- It never loads A's CSS.
- B's sections live in `src/b/` and reuse A's data and behaviour components: `Photo`, `OpenNow`, `Clip`, `HoursRows`, `LangLinks`, `SHOP`, `PHOTOS`, `BRANDS` and the i18n dictionaries.

**Tech Stack:** Next.js 16 static export, React 19, TypeScript, Tailwind v4, lucide-react, GSAP (footer only), node:test with Playwright.

**Spec:** `kyrillou/docs/superpowers/specs/2026-12-04-site-b-mediterranean-design.md`

## Global Constraints
- **Photos:** real shop photos only, at their native 268 px width. No AI, no upscaling. Never render a photo wider than 300 CSS px.
- **Palette:**
  - paper `#fbf8f3`, ink `#10202e`, sea `#145da0`, foam `#e6f0f7`, sand `#f1e6d3`, night `#0b2540`, mute `#4f6070`;
  - no gradients, glass or glow in B's own sections.
- **Font:** `@fontsource-variable/manrope` (exact version, published at least two weeks ago).
- **Copy:**
  - only existing dictionary strings, plus `b.inside` ("Take a look inside" / "Ρίξτε μια ματιά μέσα") and `b.sign` ("Look for the navy sign" / "Αναζητήστε τη σκούρα μπλε πινακίδα");
  - credentials as written.
- **Behaviour:**
  - reduced motion means no animation and no autoplay;
  - nothing hidden behind an animation;
  - native scroll.
- **Site A:** `out/en/index.html` and `out/el/index.html` unchanged apart from build ids and the Next routing hint.
- **Commits:** end with the session's Co-Authored-By and Claude-Session lines. Push only to `claude/intelligent-planck-3lbvsd`.

## Review Focus
1. Greek strings are longer. At 320 px on `/b/el/`, nothing may overflow sideways, and the buttons must stay whole (Task 5 test).
2. The sticky phone bar must never cover the last section's buttons; Visit's Directions must take its own click (Task 4 test).
3. Low-resolution photos must not be shown blown up: every B photo is at most 300 CSS px wide at 1440 and 375 (Task 3 test).
4. Reduced motion means the video shows a still with no toggle, and no CSS animations run (Task 3 and Task 5 tests).
5. Keyboard: the hero's Call link shows a visible focus outline (Task 2 test).

---

### Task 1: B's route, layout and styles

**Files:**
- Create: `src/lib/meta.ts` (with `generateStaticParams` and `generateMetadata` moved out of `app/[locale]/layout.tsx`)
- Modify: `app/[locale]/layout.tsx` (re-export from `src/lib/meta.ts`; everything else as is)
- Move: `app/footer/[locale]/` → `app/b/[locale]/`
- Rewrite: `app/b/[locale]/layout.tsx`
- Rewrite: `src/styles/tailwind.css`
- Revert: the `base` prop in `src/sections/Header.tsx` (B stops using A's header). `LangLinks` keeps `base`.
- Test: `tests/e2e/site.test.mjs` (replace the "footer version" test)

**Interfaces:**
- Produces:
  - `generateStaticParams(): { locale: Locale }[]`;
  - `generateMetadata({ params }): Promise<Metadata>`, with B's canonical pointing to A's pages;
  - B's Tailwind tokens: `bg-paper text-ink text-sea bg-foam bg-sand bg-night text-mute font-sans`;
  - the CSS variable `--header-h: 4.5rem`.

- [ ] **Step 1: Write the failing test** `B shell: own layout, no site A styles, the main site untouched`:
  - `fetch('/b/en/')` is ok;
  - its HTML matches `<html lang="en"`;
  - it does not include `class="site-header"`;
  - `/en/` does not include `bg-paper`;
  - in the browser, `getComputedStyle(document.body).backgroundColor === 'rgb(251, 248, 243)'` and the body font family includes `Manrope`.
- [ ] **Step 2:** `npm run build && npm run e2e`. Expect this test to fail with a 404 on `/b/en/`.
- [ ] **Step 3:** Install `@fontsource-variable/manrope`.
- [ ] **Step 4:** Move the metadata.
- [ ] **Step 5:** Rename the route.
- [ ] **Step 6:** Write the B layout:
  - `<html lang>`, with `<body className="bg-paper font-sans text-ink antialiased">`;
  - the JSON-LD from `opticianJsonLd`;
  - viewport `{ viewportFit: 'cover', themeColor: '#fbf8f3' }`.
- [ ] **Step 7:** Write `tailwind.css`:
  - `@import 'tailwindcss' source(none)`;
  - `@source` for `../b`, `../components/ui` and `../../app/b`;
  - `@theme` with the palette and font;
  - the footer's shadcn tokens, night-sea themed: `--background` night, `--foreground #f4efe6`, `--primary #8ec5f0`, `--secondary #e8d2ac`, `--muted-foreground #a8bccf`, `--border #2c4c6c`;
  - remove the `--ease-*` reset, since A's tokens are no longer present.
- [ ] **Step 8:** Change the footer's `font-family: var(--sans)` to `var(--font-sans)`.
- [ ] **Step 9:** Build, run `npm test`, run `npm run e2e`. Expect all to pass. Diff A against the previous build: unchanged.
- [ ] **Step 10:** Commit `feat(site-b): own route, layout and daylight theme`.

### Task 2: Header, opening and phone action bar

**Files:**
- Create: `src/b/Arch.tsx`, `src/b/Header.tsx`, `src/b/Hero.tsx`, `src/b/ActionBar.tsx`
- Modify: `app/b/[locale]/page.tsx`
- Test: `tests/e2e/site.test.mjs`

**Interfaces:**
- Produces: `Arch({ photo, locale, sizes, priority?, className? })`. It wraps `Photo` in an arch frame: `rounded-t-full rounded-b-3xl`, `overflow-hidden`, and an image that covers the frame.
- Every section has the signature `export default function X({ t, locale }: { t: Dict; locale: Locale })`.
- Section ids: `top`, `inside`, `collections`, `optometrist`, `reviews`, `visit`.

- [ ] **Step 1: Write the failing test** `B opening: name, Call and Directions in the first phone screen; the bar leaves before the footer; the language switch stays on B`. At 375×667:
  - h1 is `t.hero.label`;
  - a visible link to `SHOP.phoneHref` and one to `SHOP.googleDirections` both have `getBoundingClientRect().bottom <= 667`;
  - `.site-header`-free `header a[hreflang="el"]` has href `/b/el/`;
  - after scrolling halfway down the page, `[data-action-bar]` is inside the viewport;
  - after scrolling to the bottom, it is not;
  - the bar's open-status link points to `#visit`;
  - `focus()` on the hero Call link gives `outlineStyle !== 'none'`.
- [ ] **Step 2:** Build and run e2e. Expect a failure (no h1).
- [ ] **Step 3: Header.** A white pill, `sticky top-3 z-50`, with:
  - the brand;
  - nav links `#collections #optometrist #reviews #visit` (`md:` and up);
  - `LangLinks base="/b"`;
  - a sea Call pill (`md:` and up).
- [ ] **Step 4: Hero.**
  - left column: an `OpenNow` chip, h1 `t.hero.label`, intro `t.metaDescription`, Call (filled sea) and Directions (outlined) pills, `t.hero.address` with a MapPin icon, and a five-star `t.reviews.rating` link to `SHOP.reviewsUrl`;
  - right column: three `Arch` photos (`shopfront` as `priority`, `interior`, `counter`), the side ones offset.
- [ ] **Step 5: ActionBar.** The last child of `<main>`: `sticky bottom-3 md:hidden`, with `data-action-bar`. It holds an `OpenNow` link to `#visit`, a Call pill and a Directions pill.
- [ ] **Step 6:** Build and run e2e. Expect a pass.
- [ ] **Step 7:** Commit `feat(site-b): header, opening and phone action bar`.

### Task 3: Inside the shop and the collections

**Files:**
- Create: `src/b/Inside.tsx`, `src/b/Collections.tsx`
- Modify: `src/i18n/en.ts` and `src/i18n/el.ts` (add `b: { inside, sign }`), `app/b/[locale]/page.tsx`
- Test: `tests/e2e/site.test.mjs`

- [ ] **Step 1: Write the failing test** `B inside and collections: video with a pause button, every brand, photos in three groups and never blown up; reduced motion: a still`:
  - the `#inside h2` is `t.b.inside`;
  - after scrolling to `#inside`, a button named `t.hero.pause` appears;
  - all of `BRANDS` appear as text in `#inside`;
  - `#collections` has h3s `optical / sun / kids`, holding 3, 7 and 2 images;
  - every `main img` has a rendered width of at most 300 at 1440×900 and at 375×812;
  - under reduced motion, `#inside` has no button and the video is paused.
- [ ] **Step 2:** Build and run e2e. Expect a failure.
- [ ] **Step 3: Inside.**
  - an arch-framed `Clip` (pass `t.hero.pause` and `t.hero.play`), styled from its wrapper: `[&_video]`, `[&_.clip-toggle]`;
  - beside it, `t.brands.title`, the `BRANDS` as pills (`lang={enLang(locale)}`) and `t.brands.more`.
- [ ] **Step 4: Collections.** `t.collections.title`, then one `Arch` grid per group in `PHOTOS` order. The grid is 2 columns on phones, 3 at `sm`, 4 at `lg`; grid items are capped at `max-w-[300px]`.
- [ ] **Step 5:** Build and run e2e. Expect a pass.
- [ ] **Step 6:** Commit.

### Task 4: Optometrist, reviews and visit

**Files:**
- Create: `src/b/Optometrist.tsx`, `src/b/Reviews.tsx`, `src/b/Visit.tsx`
- Modify: `app/b/[locale]/page.tsx`
- Test: `tests/e2e/site.test.mjs`

- [ ] **Step 1: Write the failing test** `B optometrist, reviews and visit: credentials as written, rating with five stars, seven days of hours, maps links clickable above the phone bar`:
  - the `#optometrist h2` is `t.optometrist.title`, and its four `li` items equal `t.optometrist.services`;
  - `#reviews` contains `t.reviews.rating`, an svg with 5 paths, and a link to `SHOP.reviewsUrl`;
  - `#visit tbody tr` count is 7;
  - links to `SHOP.googleDirections`, `SHOP.appleDirections` and `SHOP.phoneHref` exist in `#visit`;
  - the caption `t.b.sign` is present;
  - at 375×812, after `scrollIntoView` of the Visit Google Maps link plus 100 px, `onTop(link)` is true.
- [ ] **Step 2:** Build and run e2e. Expect a failure.
- [ ] **Step 3: Optometrist.** A sea panel (`bg-sea text-white rounded-[2rem]`) holding:
  - the h2 `t.optometrist.title`;
  - the services in a `ul`, with lucide `Eye`, `Glasses`, `Timer` and `Smile` icons in order.
- [ ] **Step 4: Reviews.** A sand band with a big "5.0", five `STAR` paths (A's star path), `t.reviews.rating` and `t.reviews.link`.
- [ ] **Step 5: Visit.** h2 `t.visit.title`, with:
  - the hours table `<HoursRows t={t} />` (caption `t.visit.hours`);
  - the address and phone;
  - Google Maps, Apple Maps and Instagram pills;
  - an `Arch` of the shopfront with the `t.b.sign` caption.
- [ ] **Step 6:** Build and run e2e. Expect a pass.
- [ ] **Step 7:** Commit.

### Task 5: Footer, motion and the full-page check

**Files:**
- Modify: `app/b/[locale]/page.tsx` (CinematicFooter `heading={t.tagline}`), `src/styles/tailwind.css` (motion classes)
- Test: `tests/e2e/site.test.mjs`

- [ ] **Step 1: Write the failing test** `B whole page: footer on night sea, no overflow at 320 in Greek, no console errors; reduced motion: no animations`:
  - the footer h2 is `t.tagline`;
  - the footer background is `rgb(11, 37, 64)`;
  - on `/b/el/` at 320×568, `scrollWidth - innerWidth === 0`, and no `main a` is wider than the viewport;
  - there are no console errors;
  - under reduced motion, `document.getAnimations().length === 0` after scrolling through the page.
- [ ] **Step 2: Motion CSS**, inside `@media (prefers-reduced-motion: no-preference) { @supports (animation-timeline: view()) { … } }`:
  - `.b-rise` (photos: from `translate: 0 2rem; opacity: .4`, `animation-timeline: view()`, `animation-range: entry 0% entry 70%`);
  - `.b-drift-l` and `.b-drift-r` (the hero side arches drift out and tilt 4°, `animation-timeline: scroll(root)`, range `0 70svh`).
- [ ] **Step 3:** Build and run all tests. Expect them to pass.
- [ ] **Step 4:** Screenshots at 1440×900, 375×812, 375×667, 320×568 and EL 375. Look at each: fit, spacing, contrast, the photos' arch frames, no header overlap.
- [ ] **Step 5:** Commit, then push.

### Task 6: Preview and publish

**Files:** scratchpad `preview-b/` only (`make-preview-b.mjs` keeps `b/(en|el)`; the launcher title becomes "Kyrillou Eyecare Daylight").

- [ ] **Step 1:** Rebuild the preview. Run `check-preview-b.mjs`. Expect no failed requests and no console errors, the footer revealed, and the Greek switch staying on B.
- [ ] **Step 2:** Republish the same launcher path, so it keeps https://claude.ai/artifact/FDH2FQvtvRnV5U7YjAQMd5. Use `files` with `null` for paths no longer present.
