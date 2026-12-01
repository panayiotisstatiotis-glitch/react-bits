import type { Locale } from '../i18n/index.ts'
import type { FrameId } from './frames.ts'

export type FrameAssets = {
  /** Generated GLB (high tier). null = no generated model: use the code-built `Glasses`. */
  model: string | null
  /** Simplified GLB for the low tier. */
  modelLow: string | null
  /** Lens / frame masks (shared UVs) that split the generated mesh into glass and frame. */
  lensMask: string | null
  frameMask: string | null
  /** Portrait photo, or null until it is generated. */
  portrait: { avif: string; webp: string; alt: Record<Locale, string> } | null
}

const fallback: FrameAssets = { model: null, modelLow: null, lensMask: null, frameMask: null, portrait: null }

// Paths are under public/. Written by scripts/optimize-assets.mjs.
export const ASSETS: Record<FrameId, FrameAssets> = {
  panto: {
    model: '/models/panto.glb',
    modelLow: '/models/panto-low.glb',
    lensMask: '/models/panto-lens.webp',
    frameMask: '/models/panto-frame.webp',
    portrait: null,
  },
  line: fallback,
  'cat-eye': fallback,
  aviator: fallback,
  round: fallback,
  flex: fallback,
}

/** Ambient loop for the opening/background; null until generated. */
export const AMBIENT_VIDEO: { mp4: string; webm: string; poster: string } | null = null
