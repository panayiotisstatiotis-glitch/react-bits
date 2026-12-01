import { useSyncExternalStore } from 'react'
import { journey, type Tier } from './journey.ts'

const listeners = new Set<() => void>()

export function declineTier() {
  journey.tier = 'low'
  listeners.forEach((l) => l())
}

export function useTier(): Tier {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => void listeners.delete(cb)),
    () => journey.tier,
    () => 'high',
  )
}
