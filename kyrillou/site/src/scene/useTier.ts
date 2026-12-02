import { useSyncExternalStore } from 'react'
import { journey, type Tier } from './journey.ts'

const listeners = new Set<() => void>()

let held = false
function setTier(tier: Tier) {
  journey.tier = tier
  listeners.forEach((l) => l())
}

/** PerformanceMonitor's onDecline. */
export function declineTier() {
  if (!held) setTier('low')
}

// e2e hook (like window.__journey): force a tier and hold it, so software GL's PerformanceMonitor cannot change it mid-test.
;(window as unknown as { __setTier: (tier: Tier) => void }).__setTier = (tier) => ((held = true), setTier(tier))

export function useTier(): Tier {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => void listeners.delete(cb)),
    () => journey.tier,
    () => 'high',
  )
}
