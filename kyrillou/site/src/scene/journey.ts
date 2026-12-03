import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import type { SceneId } from '../content/frames.ts'
import { view } from './rects.ts'
import { reducedMotion } from './scroll.ts'

export type Tier = 'high' | 'low'

/** Low when narrow or few cores; the PerformanceMonitor can still demote later. */
export const baseTier = (): Tier =>
  window.innerWidth < 768 || navigator.hardwareConcurrency <= 4 ? 'low' : 'high'

const IDS: SceneId[] = ['top', 'collections', 'view-360', 'optometrist', 'brands', 'reviews', 'visit']
/** The tall pinned-journey sections run from "top at viewport top" to "bottom at viewport bottom". */
const JOURNEY: SceneId[] = ['top', 'collections', 'visit']

/** Read-only scroll state, written every frame by ScrollTrigger. Read it inside useFrame; never put it in React state. */
export const journey = {
  sections: Object.fromEntries(IDS.map((id) => [id, { progress: 0, active: false }])) as Record<
    SceneId,
    { progress: number; active: boolean }
  >,
  reduced: false,
  tier: 'high' as Tier,
  /** Frames rendered by the shared clock. */
  frame: 0,
}
;(window as unknown as { __journey: typeof journey }).__journey = journey

/** Starts the one scroll clock. gsap.ticker drives Lenis (and R3F); Lenis drives ScrollTrigger. */
export function startJourney() {
  gsap.registerPlugin(ScrollTrigger)
  const root = document.documentElement
  journey.reduced = reducedMotion()
  journey.tier = baseTier()
  root.classList.toggle('is-reduced', journey.reduced)

  const items = IDS.map((id) => {
    const el = document.getElementById(id)!
    const journeyRange = JOURNEY.includes(id)
    const st = ScrollTrigger.create({
      trigger: el,
      start: journeyRange ? 'top top' : 'top bottom',
      end: journeyRange ? 'bottom bottom' : 'bottom top',
    })
    return { el, st, s: journey.sections[id] }
  })
  // Own the flags: ScrollTrigger's isActive is false at progress 0 (where the opening starts) and
  // its callbacks skip exact range edges. Cheap: 7 comparisons per scroll event.
  const sync = () =>
    items.forEach(({ el, st, s }) => {
      const y = st.scroll()
      s.progress = st.progress
      s.active = y >= st.start && y <= st.end
      if (journey.reduced) {
        // Crossfade follows what is on screen, which is wider than the journey range.
        const r = view(el)
        el.toggleAttribute('data-active', r.top < innerHeight && r.bottom > 0)
      }
    })
  sync()
  ScrollTrigger.addEventListener('refresh', sync)
  if (journey.reduced) window.addEventListener('scroll', sync, { passive: true })

  let tick: ((t: number) => void) | undefined
  let lenis: Lenis | undefined
  if (!journey.reduced) {
    lenis = new Lenis({ autoRaf: false, anchors: true, lerp: 0.085, wheelMultiplier: 0.9 })
    // sync after update, inside the frame, so the camera reads this frame's scroll
    lenis.on('scroll', () => (ScrollTrigger.update(), sync()))
    tick = (t) => lenis!.raf(t * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
  }

  return () => {
    ScrollTrigger.removeEventListener('refresh', sync)
    window.removeEventListener('scroll', sync)
    items.forEach(({ st }) => st.kill())
    if (tick) gsap.ticker.remove(tick)
    lenis?.destroy()
    root.classList.remove('is-reduced')
  }
}
