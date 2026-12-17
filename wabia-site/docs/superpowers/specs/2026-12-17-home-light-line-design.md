# Home page: one line of blue light (design)

Approved by the owner on 17 Dec 2026 ("Build it") after the proposal in the session. Home page (`index.html`) only;
the quote page and the sample site keep the current Apple-style dark look.

## Why

The owner found the calm redesign plain and "AI generated": it removed half the motion. They want an identity: one
continuous stream of blue light that ties the page together, motion that feels calm, exact and engineered, and the
process van back.

## What a visitor sees

- **Loading ring → logo.** On the first visit in a browser session, a small blue ring draws itself and spins in the
  middle of a black screen (about 0.8 s), then shrinks and flies to the header logo. The real logo comes into focus
  where it lands and the ring dissolves into it. Coming back later in the session, opening a deep link (`/#pricing`)
  or landing mid-page skips the ring. The logo file is never redrawn or recoloured.
- **The line.** A thin blue line with a soft glow and a bright tip drops from the logo and is drawn down the page as
  you scroll. Its tip rides about two-thirds down the screen. Scrolling up pulls it back. It ends inside the last
  "Request a quote" button.
- **Through each key element.** The line slips behind each section's key element, which lights up (a blue glow) as the
  tip reaches it, and comes out below. Route, in order: hero phone → search card ("Your business") → concept phone in
  Work → the process road (the van drives on it) → the Launch card → the "Most picked" price card → the "Most popular"
  shop card → the final "Request a quote" button.
- **Desktop route (1000 px and wider):** from the logo down the left gutter, then element to element. Sideways runs
  happen only in the gaps between sections and inside held scenes, never across text.
- **Phones and tablets (narrower than 1000 px):** the line runs down the left edge and reaches into each key element.
- **Arrivals.** Headlines, text and key elements start slightly out of focus, smaller and faded, then sharpen and lock
  into place: about 0.7 s, strong ease-out, no bounce, short stagger. On desktop, headline letters sharpen one after
  another; phones use less blur.
- **The van.** "From enquiry to launch" gets its van back: on desktop it sits on the road while the steps slide under
  it, wheels turning, the day counter rolling (Day 1 → Launch day), and the line is the lit road behind it. On phones it
  rides down the line. No stamps or sparks.
- **Press feedback.** Buttons shrink slightly (scale 0.97) the instant they are pressed.
- **Reduced motion.** No ring, the line is already fully drawn, everything is sharp and still from the start.

## Approaches considered

1. **Line drawn in a fixed overlay through live anchor points (chosen).** One SVG over the screen; each frame it reads
   the current position of a handful of anchor points (the logo, each key element, corners in the gaps) and draws the
   line through them up to the tip. Works the same for sections that hold the screen (hero, Work, process, pricing),
   because an anchor inside a held scene simply stays put on screen.
2. One tall SVG in the page, drawn by scroll. Simple, but sections that hold the screen would slide under the line and
   break it.
3. A separate piece of line inside each section, joined at section edges. Survives held scenes, but every section
   would have to agree on entry and exit points and keep its own drawing code.

## Rules

- Tip progress follows the scroll with the same lag as the scenes (scrub 0.5) so the line feels attached.
- Each anchor has a scroll position where the tip reaches it: for anchors in normal flow, when the anchor is two-thirds
  down the screen; for anchors inside a held scene, a point on that scene's own scroll range.
- Segments through a key element are not drawn (the element covers the line); that element gets `is-lit`.
- Easing per the design-engineering skill: custom strong ease-out for arrivals, strong ease-in-out for the ring's
  flight, no `ease-in`, no overshoot. UI feedback under 300 ms.
- Only `transform`, `opacity` and the line's own path change per frame; blur stays at or under 12 px (6 px on phones).
- Words, prices, sections, links, the quote form and the backend are unchanged.

## Left to the builder

Exact anchor offsets per section (tuned with screenshots so the line never crosses text), the glow's look, the ring's
size, and how the van's day counter is styled in the dark theme.
