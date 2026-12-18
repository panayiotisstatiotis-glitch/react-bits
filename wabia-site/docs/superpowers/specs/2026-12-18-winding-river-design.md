# Home page: a winding river behind the letters

Approved by the owner on 2026-12-18 ("Build winding river"), after seeing the live river cross the start of
"Built for the phone in your customer's hand." in a wide Safari window.

## Intent

The owner wants three things: the river passes **behind the letters**, it **winds** down the page in natural curves
"just how they go down the mountains" instead of straight lines and right angles, and it is **bigger**.

## Findings that shaped it

- The lanes come from the header bar, which stays centred at 1440px, while the page text keeps a fixed margin
  (`--gutter`, 64px). Above 1440px wide the river drifts into the content: at 1920 it runs 272px in. The checks only
  covered 1440 and narrow windows.
- Three opaque panels sit inside their own layers: the hero screen and the hero paper (in the sticky hero stage) and
  the Process sheet (`.process` is isolated). One layer under the page would vanish behind them.
- Black letters on the river's navy bed would be unreadable, so the river cannot keep its deep colours on light
  panels once letters sit on top.

## Design

- **Under the page.** The river layer moves beneath all content (`z-index: -1`; the home page body loses its own
  background, the page colour stays on `html`). Each opaque panel it crosses gets its own copy of the river between the
  panel's background and its content: hero screen (deep colours), hero paper and Process sheet (light colours, the
  Process copy clipped to the sheet as it grows). Letters, phones, cards and buttons all paint above the river; the
  header stays above it.
- **Light colours** on the light panels: a sky-blue bed and blue-to-white strands, every colour at least 4.5:1 against
  black. Deep colours everywhere else, unchanged.
- **Winding.** The same anchors as today, but corners become wide bends (radius up to 140px wide, 56px narrow) and long
  runs meander: from the lane, the river swings inward and back in a smooth wave (wavelength 560px wide, 240px narrow;
  swing 56px wide, 12px narrow), easing back to the lane before each bend. The geometry is built from the whole route,
  so bends never reshape while the front moves. The Process road under the van stays straight.
- **Bigger.** Bed 48px wide (from 20), 18px narrow (from 8); mist and strands scale with it.
- **Lanes** from the page margin: `gutter / 2` from each window edge.
- **Unchanged:** the ring that becomes the logo, flowing strands (30 steps a second on phones), the glowing front,
  scrolling back up, key elements lighting up, reduced motion (drawn, still), the rest gate, drawing only what is near
  the screen.

## Approaches

1. Blend modes on the top layer (screen over dark, multiply over light): only pure white or black text looks on top;
   grey and blue text gets tinted and cards no longer hide the river. Rejected.
2. Cut the river out around each line of text: it vanishes in rectangles, with no water between the letters. Rejected.
3. **Chosen:** the river under the page, plus copies inside the three opaque panels.
4. Move the panels' backgrounds out of their stages into a backdrop under the river: needs duplicate sticky layers kept
   in step with the hero zoom. Fragile. Rejected.

## Left to the builder

Exact light colours, sample spacing, and tuning the swing, wavelength and dash patterns by eye within ±25%.
