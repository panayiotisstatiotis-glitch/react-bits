# River squeeze — design (short)

**Intent.** The owner wants the river "smaller when it has to fit into things (etc the van) and then it gets bigger
again", and its colours "all mixed together". The river should look like it flows through the page's things, the way
water squeezes through a gap in rocks, and read as one body of mixed blues instead of seven stripes in lanes.

## Approved design (owner: "do it" to the proposal, 2026-12-21: squeeze into every key thing)

- The half-screen meander stays as it is: its path, width, flow, the opening and pour, the dark glow behind words,
  the lit elements, the copies on the light panels, reduced motion and the rest after 3 s.
- Where it reaches a key element it narrows to fit, passes behind it, then opens back to half the window. The key
  elements: the hero phone (once it shows), the search card, the Work phone on show, the van, the "Most picked" card,
  the "Most popular" card and the last "Request a quote" button.
  - In the element's rows the river's centre is the element's centre and its half-width is the smaller of half the
    band and 0.9 × the element's half-width, so it stays hidden behind it. An element wider than the river only moves it.
  - Around the element it eases in and out with no kink: the sideways pull over about half to one screen height
    (longer for a longer pull), the narrowing over a little more than that.
  - An element counts as much as it shows (its opacity; the three Work phones count as one), so the river narrows as
    an element fades in and opens as it fades out.
  - The van. Wide screens (1000 px and up), where the van waits in the middle while the steps roll past: the van
    itself, so the river narrows into it from above and flows out below. Narrow screens: the road it rides, the line
    down the steps (the van's width, the steps' height), so the van drives down the narrowed river.
- The colours mix: the seven strands weave from bank to bank at different wavelengths and cross each other, slightly
  see-through so crossings blend. The water keeps its deep-blue banks and brighter middle. In the narrows all the
  strands squeeze into one bright stream. The light panels keep their sky-blue version.
- The river keeps its width where it slants (measured across it, not along a row), and its banks never cross.
- Cost: the stretch near the screen is rebuilt only when what shapes it changes (the 240 px cut, or a key element
  moving against the page: held scenes, fades). Measured on a slowed phone (CPU × 4) against the live river; if it
  stutters more, phones get fewer strands.
- Videos before it goes live; the owner says yes before any deploy.

## Approaches

1. **Picked: narrows on the page-attached meander.** Each frame reads the key elements' live boxes; the rows near the
   screen get the pull and the narrowing; the strands' streaks stay anchored on whole dash periods above the reshaped
   stretch. The river keeps moving with the page everywhere.
2. Hold the river still while a scene holds: its shape could be worked out once per layout, but the river would stop
   moving with the page in the held scenes, and cards changing inside a scene still need work every frame.
3. Route the river through each element's centre, like the winding river: it replaces the approved meander, and the
   narrowing needs a varying width anyway.

## Left to the builder

The ramp constants, the weave's wavelengths and phases, the strands' opacities, the check thresholds, and whether an
inner core helps the shading.
