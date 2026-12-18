# Home page: a river of light, not a line

Owner's words: "i dont want it just to be a line i want it to be like a waterfall flowing and it has that neon
blue/light blue and all blues in the river that is going down." Approved design (owner: "build it"):

- **Shape:** the thin line becomes a river of light pouring down the page. Strands of deep blue, bright blue, neon blue,
  light blue and ice each slide downstream at their own speed, with bright streaks, so it shimmers like falling water.
- **Width:** about 20 px on computers (the wide route, 1000 px and up); about 8 px on phones and tablets (the narrow
  route), where the gutter beside the text is thin. The band never covers text.
- **Flow:** the water keeps moving when the visitor stops scrolling. Scrolling still pushes the front down; scrolling up
  pulls it back.
- **Glow:** a soft blue mist around the whole river, strongest at the front: a bright white-blue head with a soft halo.
- **Unchanged:** the opening ring that becomes the logo, the route behind the key elements, the elements lighting up,
  the van riding it, the rest gate (the route stops being re-measured after 3 s of stillness).
- **Reduced motion:** the whole river is drawn in all its blues and does not move.
- **Phones:** measure the cost of the constant flow (frames and idle work, phone at CPU ×4); if it is heavy, phones get
  a gentler flow.
- **Before it goes live:** a short video of it flowing goes to the owner.

## Approaches

1. **Layered SVG strokes on the existing route (picked).** A wide faint mist, a deep-blue bed, a brighter stretch at
   the front, and five thin strands drawn alongside each other (offset sideways inside the band), each dashed into long
   streaks that flow with a CSS animation of the dash offset. Reuses the route, the mask and the rest gate; the flow
   runs without script.
2. **Canvas or WebGL particles.** Most water-like, but a second renderer, a constant script loop on phones (battery),
   and the mask holes and reduced-motion handling would have to be rebuilt.
3. **An SVG turbulence filter over the line.** Organic ripple, but filters re-render the whole band every frame and are
   slow in Safari; no control over the colours of single streaks.

## Calls left to the builder

- Strands are drawn from the front back to the logo, so the streaks keep their distance from the front: when the
  visitor scrolls, the water pours with the front instead of sliding with the page.
- Exact colours, dash lengths and speeds: tuned by eye in the preview video.
