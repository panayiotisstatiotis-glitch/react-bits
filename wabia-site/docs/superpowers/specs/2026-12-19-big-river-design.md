# Big river — design (short)

**Intent.** The owner wants the river to "cover half of the screen and flow through all the screen": one big river
of blues meandering down the whole home page, behind everything. The same "do it" asks for the mobile-native pass:
the phone basics that make the site feel native.

## Approved design (owner: "do it", 2026-12-19)

- One band half the window wide (bed 50vw), sweeping from side to side down the whole page in long, slow S-curves.
  Its centre swings between ¼ and ¾ of the width, a full swing every max(1.8 × width, 1.25 × screen height) px,
  starting on the left under the logo. Its tightest bend keeps a radius over 1.25 band half-widths.
- Always there: it fills the screen top to bottom, keeps flowing, and moves with the page. No front, no tip, no route
  through the sections.
- The opening stays: the ring becomes the logo, then the river pours down from the top.
- The key elements (hero phone, search card, Work phones, process board, the two popular cards, the last button) light
  up while they are on screen.
- The van keeps its own road (the timeline line) and drives across the river.
- Readability: the river's body stays deep blue with a brighter middle, neon and light-blue currents flow through it.
  Light text on the home page gets a soft dark glow; black text on the light panels (hero paper, Process sheet) does
  not, and the river there stays sky blue.
- Phones: measured on a slowed phone (CPU ×4); if scrolling stutters (p90 frame over 34 ms), phones get fewer strands.
- Reduced motion: no pour, no flow, drawn at load.
- Videos before it goes live; the owner says yes before any deploy.
- Mobile-native: gate the one hover that is not gated (the "more" summary's sign); `touch-action: manipulation` and no
  text selection on the quote form's choice chips and "more" summaries; no long-press callout on buttons. Never
  disable zoom; the page keeps pull-to-refresh (it is a scrolling document).

## Approaches

1. **Picked: a page-attached meander.** Its points are worked out once per layout; each frame draws only the slice
   near the screen (re-cut every 240 px of scroll) and moves it with one transform. Strands start at a whole dash
   period along the river, so streaks stay put on the page while the slice moves.
2. One SVG the height of the page: no per-frame paths, but every flow tick re-dashes page-long paths, and the holes
   and panel copies need per-frame work anyway.
3. Keep the routed river and widen it: at half-screen width its tight turns fold over themselves.

## Left to the builder

Strand colours, widths, places and dash patterns within the look above; text-glow values; the pour's easing.
