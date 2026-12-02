import type { Locale } from '../i18n/index.ts'
import type { FrameId } from './frames.ts'

export type FrameAssets = {
  /** Generated GLB (high tier), front facing +z, 1.4 units wide, centred (see scripts/frames.config.mjs). */
  model: string
  /** Simplified GLB for the low tier. */
  modelLow: string
  /** 'clear': colourless glass. 'tinted': glass that keeps the lens colour/gradient (baked as vertex colours). */
  lens: 'clear' | 'tinted'
  /** Portrait photo, or null until it is generated. */
  portrait: { avif: string; webp: string; alt: Record<Locale, string> } | null
}

const generated = (id: FrameId, lens: FrameAssets['lens']): FrameAssets => ({
  model: `/models/${id}.glb`,
  modelLow: `/models/${id}-low.glb`,
  lens,
  portrait: null,
})

// Paths are under public/, written by scripts/optimize-assets.mjs. The lens kind mirrors scripts/frames.config.mjs.
export const ASSETS: Record<FrameId, FrameAssets> = {
  panto: generated('panto', 'clear'),
  line: generated('line', 'clear'),
  'cat-eye': generated('cat-eye', 'tinted'),
  aviator: generated('aviator', 'tinted'),
  round: generated('round', 'clear'),
  flex: generated('flex', 'clear'),
}

/** Ambient loop for the opening/background; null until generated. */
export const AMBIENT_VIDEO: { mp4: string; webm: string; poster: string } | null = null
