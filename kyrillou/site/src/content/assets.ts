import type { Locale } from '../i18n/index.ts'
import type { FrameId } from './frames.ts'

export type FrameAssets = {
  /** Generated GLB (high tier), front facing +z, 1.4 units wide, centred (see scripts/frames.config.mjs). */
  model: string
  /** Simplified GLB for the low tier. */
  modelLow: string
  /** 'clear': colourless glass. 'tinted': glass that keeps the lens colour/gradient (baked as vertex colours). */
  lens: 'clear' | 'tinted'
  /** Portrait (960w; 480w and 1600w siblings exist as -480/-1600). */
  portrait: { avif: string; webp: string; alt: Record<Locale, string> }
}

const portrait = (id: FrameId, en: string, el: string): FrameAssets['portrait'] => ({
  avif: `/img/${id}-960.avif`,
  webp: `/img/${id}-960.webp`,
  alt: { en, el },
})

const generated = (id: FrameId, lens: FrameAssets['lens'], alt: [string, string]): FrameAssets => ({
  model: `/models/${id}.glb`,
  modelLow: `/models/${id}-low.glb`,
  lens,
  portrait: portrait(id, ...alt),
})

// Paths are under public/, written by scripts/optimize-assets.mjs. The lens kind mirrors scripts/frames.config.mjs.
export const ASSETS: Record<FrameId, FrameAssets> = {
  panto: generated('panto', 'clear', ['A woman with short dark hair wearing the tortoiseshell Panto frame (placeholder design)', 'Γυναίκα με κοντά σκούρα μαλλιά που φοράει τον σκελετό Panto από ταρταρούγα (δοκιμαστικός σχεδιασμός)']),
  line: generated('line', 'clear', ['A grey-haired man resting his chin on his hand, wearing the thin gold Line frame (placeholder design)', 'Άντρας με γκρίζα μαλλιά που ακουμπά το πηγούνι στο χέρι και φοράει τον λεπτό χρυσό σκελετό Line (δοκιμαστικός σχεδιασμός)']),
  'cat-eye': generated('cat-eye', 'tinted', ['A woman with dark hair pulled back, wearing black cat-eye sunglasses (placeholder design)', 'Γυναίκα με μαύρα μαλλιά μαζεμένα πίσω που φοράει μαύρα γυαλιά ηλίου cat-eye (δοκιμαστικός σχεδιασμός)']),
  aviator: generated('aviator', 'tinted', ['A man with dark curly hair wearing gold aviator sunglasses with green lenses (placeholder design)', 'Άντρας με σκούρα σγουρά μαλλιά που φοράει χρυσά γυαλιά ηλίου aviator με πράσινους φακούς (δοκιμαστικός σχεδιασμός)']),
  round: generated('round', 'clear', ['A smiling girl with shoulder-length brown hair wearing navy round glasses (placeholder design)', 'Χαμογελαστό κορίτσι με καστανά μαλλιά ώς τους ώμους που φοράει ναυτικά μπλε στρογγυλά γυαλιά (δοκιμαστικός σχεδιασμός)']),
  flex: generated('flex', 'clear', ['A smiling boy looking up, wearing light-blue square glasses (placeholder design)', 'Χαμογελαστό αγόρι που κοιτάζει ψηλά και φοράει γαλάζια τετράγωνα γυαλιά (δοκιμαστικός σχεδιασμός)']),
}

/** Silent ambient loop (crossfaded, so the loop point is invisible) with a poster. */
export const AMBIENT_VIDEO = { mp4: '/video/ambient.mp4', webm: '/video/ambient.webm', poster: '/video/ambient-poster.webp' }
