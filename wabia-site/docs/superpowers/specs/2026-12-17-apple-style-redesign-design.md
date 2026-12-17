# Apple-style redesign (dark) — design

Approved in chat on 2026-12-17: the owner asked for the site to look and move "more fluid, like Apple, so it looks
professional, not like this", and chose **mostly black** (Apple's iPhone Pro pages) over mostly white.

## Intent

The site reads as a loud poster: a stretched display font, all-caps typewriter labels, and props (ruler, tape
banners, ticket stubs with barcodes and stamps, giant outlined words, custom cursor, click sparks, magnetic buttons,
tilting cards). Its motion tilts, slants and stamps. The owner wants the calm, polished feel of Apple's own pages.

## Goals

- One clean type system: Apple's system font (SF Pro on iPhones and Macs, the device's standard font elsewhere),
  semibold headlines with tight tracking, sentence case, no monospace labels.
- Remove the props listed above. Price cards become plain rounded dark cards; the featured one gets a blue ring and a
  small label.
- Calm motion: fade, rise, gentle zoom, no overshoot. Buttons press in on touch-down (already there; keep).
- Keep the light/dark rhythm already in place (mostly black; the hero's phone backdrop, the process sheet and the
  quote form stay Apple off-white).

## Non-goals

- No change to words, prices, the quote form's fields and validation, the backend, or page structure.
- No spring physics or drag/flick gestures: nothing on the site is dragged, so "fluid" here means smooth scroll scenes
  and instant press feedback. No new animation library.
- No new imagery (that would be invented).

## Anti-goals

- Anything that locks or hijacks scrolling, or breaks reduced motion, keyboard use or contrast.

## Approaches

1. **Restyle in place (chosen).** Same sections, components and scroll scenes; change the type tokens, delete the
   props, restyle cards/buttons/nav, and rewrite the scene timelines without tilts or stamps. Smallest change that
   reaches the look; keeps every effect the owner asked for (plan by plan, then all three).
2. Rebuild the page on new apple.com-style layouts. Rejected: far more work, and it throws away the scroll scenes
   the owner asked for.
3. Only calm the motion. Rejected: the "not professional" look comes mostly from the type and props.

## Decisions (builder's calls, stated)

- Font stack: `-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'SF Pro Display', 'Helvetica Neue', 'Segoe UI',
  Roboto, Helvetica, Arial, sans-serif`. The Anybody and Martian Mono packages go (two fewer font downloads). The
  concept mock-ups and the sample site follow the same font.
- Cards on black: `#1d1d1f`, 28px radius. Featured: 2px blue ring + a small blue label ("Most picked" for websites,
  "Most popular" for shops, the words already used).
- Buttons: Apple pills; primary blue fill, secondary blue outline. Card buttons are blue.
- Hero headline becomes one size, sentence case, "everywhere." in Apple blue. Hero scroll zoom into the phone stays,
  without the blueprint dimensions and figure captions. iOS-style notifications stay.
- Process: the held, step-by-step scene stays (wide screens) without the van, day counter, stamps and sparks; each
  step lights up in turn along a thin blue progress line. Phones: steps rise in as they arrive.
- Statement: words light up as you read (no rise), the two searches in blue.
- Titles fade up as a whole instead of letter by letter.
- Unused effect components (ClickSpark, TargetCursor, Magnet, TextPressure, SpotlightCard, Ruler, Tapes) are deleted.

## Left to the builder

Exact sizes, spacing and timings, within Apple's ranges: headlines 600 weight, -0.015em; body 17px/1.47; ledes 21px;
eases `power2/power3.out`; no `back.out`.
