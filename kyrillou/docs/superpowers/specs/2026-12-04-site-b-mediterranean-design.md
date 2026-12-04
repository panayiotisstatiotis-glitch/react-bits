# Site B: Mediterranean daylight

**Intent.** Two different websites for Kyrillou Eyecare, so the owner can compare them. Site A is dark, warm and cinematic: serif headings, a gold accent, a photo strip and the glasses prelude. Site B is bright daylight, closer to the real shop, which is white and blue: white shelving, a navy sign and a blue sky. B keeps the cinematic footer the user asked for. Approved by the user's pick on 2026-12-04.

## Approaches (the user picked the second)
1. **Eye chart:** light and typographic, a red accent and an eye-test chart in the opening. The most "optician".
2. **Mediterranean daylight (picked):**
   - colours: off-white, Paphos sea blue and sand;
   - shapes: rounded, with arch-topped photo frames;
   - content: real photos, the shop video and a sticky Call / Directions bar.
3. **Fashion magazine:** cream paper, huge brand names, photos at mixed sizes. The busiest of the three.

## Constraints (the owner's brief, unchanged)
- **Real photos only:**
  - no AI, no upscaling or enhancing;
  - the photos are 268 px wide portrait frames from the owner's video, so they show as arch cards about 300 px wide at most, never full-bleed;
  - no 3D;
  - credentials exactly as written, and no invented quotes.
- **Behaviour:**
  - native scroll;
  - reduced motion means everything is still;
  - nothing waits on an animation.
- **Reachability:**
  - hours, address and phone are each one tap away;
  - on a phone, Call and Directions can be found in under 3 seconds.
- **Language and access:** bilingual EN/EL, accessible.

## Design (builder's calls)
- **Palette:**
  - paper `#fbf8f3`, ink `#10202e`;
  - sea `#145da0` for buttons and links (white text on it is 6.8:1);
  - foam `#e6f0f7`, sand `#f1e6d3`;
  - the footer in night sea `#0b2540`;
  - no gradients, glass or glow in B's own sections.
- **Type:** Manrope (self-hosted, has Greek), extrabold headings and regular body. Site A uses a serif with Commissioner.
- **Shapes:** arch-topped photo frames like whitewashed doorways, pill buttons, rounded panels.
- **Sections:**
  1. A floating white header pill: brand, nav (desktop), EN/ΕΛ, Call (desktop).
  2. Opening:
     - live open status;
     - h1 "Optician in Paphos";
     - the meta description as the intro;
     - Call and Directions;
     - address and the 5.0 Google rating;
     - three arch photos: shopfront, interior, counter.
  3. "Take a look inside": the walk-through video in an arch (reuses A's Clip), with the brands as pills.
  4. Collections: Optical, Sunglasses and Kids, as grids of arch photos.
  5. "Constantina, your optometrist": a sea-blue panel listing the services with icons.
  6. Reviews: 5.0, five stars, a link to the reviews.
  7. Find us:
     - hours table, address, phone;
     - Google and Apple Maps, Instagram;
     - a shopfront thumbnail captioned "Look for the navy sign".
  8. The cinematic footer, re-coloured night sea, with the heading "See the difference."
- **Phones:** a sticky bottom bar with the open status (links to the hours), Call and Directions. It scrolls away with the page before the footer.
- **Motion:**
  - scroll-linked CSS only: the side arches drift, and photos rise as they come into view;
  - off under reduced motion;
  - the video is muted with a pause button.
- **Build:**
  - Tailwind with its reset (B no longer loads A's CSS);
  - sections in `src/b/`;
  - its own root layout at `app/b/[locale]/` (renamed from `app/footer/`);
  - shared metadata moved to `src/lib/meta.ts`;
  - site A's output unchanged.
- **New copy (EN/EL):** "Take a look inside" and "Look for the navy sign". Everything else reuses existing strings.

## Non-goals
- No photo viewer.
- No map embed: Directions buttons instead.
- No phone menu: it's one page, and the sticky bar covers the actions.
- No new photos.

## Left to the builder
Exact spacing, sizes and icon choices.

## Revision (2026-12-04): site A's colours, made glossy
At the user's request: "change the colours of the B website so they are the same as the first and make it glossy."
- **Palette:** site A's tokens: obsidian `#0e0c0a`, espresso `#1a1410`, umber `#2b221b`, bone `#eee7db`, taupe `#a39886`, gold `#e3b778`. The footer is coloured as on site A.
- **Gloss, as a material:**
  - lacquered dark surfaces with a lit top edge (header, phone bar, chips, the optometrist panel);
  - polished gold buttons;
  - a gold rim on every arch, like gold-rimmed spectacles.
  - The photos are untouched: the rim is drawn under a transparent border. Still no glow or blur effects.
- **Unchanged:** layout, type, copy and behaviour.
