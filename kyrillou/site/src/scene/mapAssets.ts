import * as THREE from 'three'
import { streetFrame, withinRadius, type MapData } from './map.ts'
import { buildingGeometry, roadGeometry, windowTextures } from './mapGeometry.ts'

export type MapAssets = {
  frame: ReturnType<typeof streetFrame>
  buildings: THREE.BufferGeometry
  roads: THREE.BufferGeometry
  win: ReturnType<typeof windowTextures>
}

// One build per tier for the page's lifetime: fetched and built on idle, long before the section arrives.
const cache = new Map<boolean, Promise<MapAssets | null>>()
const done = new Map<boolean, MapAssets | null>()
/** The built assets if they are ready now (so a remount shows the town on its first frame). */
export const peekMap = (low: boolean) => done.get(low) ?? null

export function loadMap(low: boolean): Promise<MapAssets | null> {
  let p = cache.get(low)
  if (!p) {
    p = fetch('/map/paphos.json')
      .then((r) => r.json() as Promise<MapData>)
      .then((full) => {
        const map = low ? withinRadius(full, 300) : full
        return {
          frame: streetFrame(map.roads),
          buildings: buildingGeometry(map.buildings, (c) => Math.hypot(c[0], c[1]) < 14),
          roads: roadGeometry(map.roads),
          win: windowTextures(),
        }
      })
      .catch(() => null) // no map: the scene still shows sky, ground and the shop, and the panel stays visible
    p.then((a) => done.set(low, a))
    cache.set(low, p)
  }
  return p
}

/** Starts the build when the browser is idle. */
export const preloadMap = (low: boolean) => {
  const run = () => void loadMap(low)
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 4000 })
  else setTimeout(run, 1500)
}
