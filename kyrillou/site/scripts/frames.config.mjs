// Per-frame processing config for optimize-assets.mjs. Edit here, never ad hoc in the script.

/** Every frame is scaled to this front width (1 unit = 100 mm, as in Glasses.tsx), so frames are interchangeable. */
export const FRAME_WIDTH = 1.4

/**
 * rotateY: radians applied so the front faces +z (temples run towards -z). Raw models are centred
 * on x, then y, and the front plane is moved to z = 0.
 * lens: how the lenses are found in the base-colour atlas, and how they render.
 *   mode 'clear'  - colourless glass (the lens texels are white/grey placeholders)
 *   mode 'tinted' - glass that keeps the lens's own colour (sunglasses)
 *   lum/sat in 0..1, hue in degrees (optional): a texel is lens when all hold.
 *   coverage: optional [min, max] share of the triangles that may be lens (default COVERAGE).
 *   minShare / minTris: a UV chart is a lens when at least this share of its triangles pass the colour
 *   rule and it has at least this many triangles (rivets and nose pads are smaller). See lensMask().
 */
const clear = { mode: 'clear', lum: [0.6, 1], sat: [0, 0.14], minShare: 0.3, minTris: 1000 }

export const FRAMES = {
  panto: { rotateY: 0, lens: clear },
  line: { rotateY: Math.PI, lens: clear }, // raw model faces -z
  'cat-eye': { rotateY: 0, lens: { mode: 'tinted', lum: [0.15, 1], sat: [0, 0.1], minShare: 0.3, minTris: 1000 } }, // grey gradient lenses on black acetate
  aviator: { rotateY: 0, lens: { mode: 'tinted', lum: [0.34, 0.48], sat: [0.38, 0.55], hue: [84, 100], minShare: 0.3, minTris: 1000 } }, // bottle green
  round: { rotateY: 0, lens: clear },
  flex: { rotateY: 0, lens: clear },
}

/** Lens share of the mesh triangles outside this range means the rule missed (or flooded) the lenses: fail the build. */
export const COVERAGE = [0.02, 0.6]
