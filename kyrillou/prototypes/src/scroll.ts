import Lenis from 'lenis'
import * as THREE from 'three'

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches

/** Scroll progress through the page, 0 → 1. Read every frame; never stored in React state. */
export const scroll = { p: 0, lenis: null as Lenis | null }

export function startScroll() {
  // Reduced motion keeps native scrolling: no smoothing, no inertia.
  if (!reducedMotion()) scroll.lenis = new Lenis({ autoRaf: false, lerp: 0.085, wheelMultiplier: 0.9 })
  return () => {
    scroll.lenis?.destroy()
    scroll.lenis = null
  }
}

/** Called once per frame from the render loop so scroll, camera and text share one clock. */
export function tickScroll(ms: number) {
  scroll.lenis?.raf(ms)
  const max = document.documentElement.scrollHeight - window.innerHeight
  scroll.p = max > 0 ? THREE.MathUtils.clamp(window.scrollY / max, 0, 1) : 0
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
/** 0 → 1 as p moves from a to b. */
export const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a))
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
export const easeOut = (t: number) => 1 - (1 - t) ** 3
/** Frame-rate independent exponential approach (critically damped feel). */
export const damp = (cur: number, target: number, lambda: number, dt: number) =>
  THREE.MathUtils.damp(cur, target, lambda, Math.min(dt, 0.05))
