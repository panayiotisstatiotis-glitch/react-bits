// Bakes the Paphos map around the pin into public/map/paphos.json (metres from the pin, 0.1 m grid).
// Tries Overpass once; if it is unreachable, writes a seeded procedural town of the same shape.
// Re-bake the real map later with `node scripts/bake-map.mjs` (needs overpass-api.de to answer).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { project, buildingHeight, centroid } from '../src/scene/map.ts'

const PIN = [34.774459, 32.418925]
const R = 700
const q = (n) => Math.round(n * 10) / 10
const qp = (p) => [q(p[0]), q(p[1])]
const WALK = new Set(['footway', 'path', 'steps', 'cycleway', 'pedestrian', 'corridor', 'bridleway', 'track'])

/** Overpass `out geom` JSON -> paphos.json. Open building ways are dropped (they are not buildings). */
export function bakeOverpass(json) {
  const buildings = []
  const roads = []
  for (const e of json.elements ?? []) {
    if (e.type !== 'way' || !e.geometry?.length) continue
    const pts = e.geometry.map((g) => qp(project(g.lat, g.lon)))
    if (e.tags?.building) {
      const [a, b] = [pts[0], pts.at(-1)]
      if (pts.length < 4 || a[0] !== b[0] || a[1] !== b[1]) continue
      const c = centroid(pts)
      if (Math.hypot(c[0], c[1]) > R + 20) continue
      buildings.push({ poly: pts, h: q(buildingHeight(e.tags)) })
    } else if (e.tags?.highway && !WALK.has(e.tags.highway)) {
      roads.push(e.tags.name ? { line: pts, name: e.tags.name } : { line: pts })
    }
  }
  return { source: 'osm', buildings, roads }
}

function rng(seed) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

/**
 * A believable stylised town when OSM is out of reach: an E-W "Nikodimou Mylona" through the pin
 * (the shop stands north of it, front to the south), cross streets, and blocks cut into plots of mostly
 * 2-4 levels with the odd taller building.
 */
export function proceduralMap() {
  const r = rng(24280)
  const pick = (a) => a[Math.floor(r() * a.length)]
  const MAIN = 9 // z of Nikodimou Mylona
  // street lines (centre), with irregular spacing; the cross streets keep clear of the shop (|x| >= 60)
  const xs = [-690, -560, -430, -330, -225, -140, -60, 70, 150, 245, 345, 450, 570, 690]
  const zs = [-690, -560, -440, -330, -215, -110, MAIN, 120, 215, 330, 440, 560, 690]
  const roads = []
  for (const z of zs) roads.push(z === MAIN ? { line: [[-720, z], [720, z]], name: 'Nikodimou Mylona' } : { line: [[-720, z], [720, z]] })
  for (const x of xs) roads.push({ line: [[x, -720], [x, 720]] })

  const buildings = []
  const levels = () => pick([2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 2, 3, 1, 6]) * 3.2
  const plot = (x0, z0, x1, z1, depth) => {
    const w = x1 - x0
    const d = z1 - z0
    if (depth > 0 && (w > 26 || d > 26) && w * d > 260) {
      // split the long side
      if (w >= d) {
        const m = x0 + w * (0.4 + r() * 0.2)
        plot(x0, z0, m, z1, depth - 1)
        plot(m, z0, x1, z1, depth - 1)
      } else {
        const m = z0 + d * (0.4 + r() * 0.2)
        plot(x0, z0, x1, m, depth - 1)
        plot(x0, m, x1, z1, depth - 1)
      }
      return
    }
    if (r() < 0.1 || w < 5 || d < 5) return
    const g = 0.7 // party-wall gap
    const [a, b, c, e] = [x0 + g, z0 + g, x1 - g, z1 - g]
    buildings.push({ poly: [[a, b], [c, b], [c, e], [a, e], [a, b]].map(qp), h: q(levels()) })
  }
  const half = (z) => (z === MAIN ? 5.5 : 4) // half road width + pavement
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < zs.length - 1; j++) {
      const x0 = xs[i] + 4
      const x1 = xs[i + 1] - 4
      const z0 = zs[j] + half(zs[j])
      const z1 = zs[j + 1] - half(zs[j + 1])
      // no building on the shop's plot or the forecourt (the shop is a model there)
      if (x0 < 0 && x1 > 0 && z0 < 0 && z1 > 0) {
        plot(x0, z0, -40, z1, 4)
        plot(40, z0, x1, z1, 4)
        plot(-40, z0, 40, -15, 3)
        continue
      }
      if (Math.hypot((x0 + x1) / 2, (z0 + z1) / 2) > R + 60) continue
      plot(x0, z0, x1, z1, 5)
    }
  const inside = buildings.filter((b) => {
    const c = centroid(b.poly)
    return Math.hypot(c[0], c[1]) <= R && !(Math.abs(c[0]) < 8 && Math.abs(c[1]) < 12)
  })
  return { source: 'procedural', buildings: inside, roads }
}

async function fetchOverpass() {
  const [lat, lng] = PIN
  const query = `[out:json][timeout:25];(way["building"](around:${R},${lat},${lng});way["highway"](around:${R},${lat},${lng}););out geom;`
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(40_000),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let map
  try {
    map = bakeOverpass(await fetchOverpass())
    if (!map.buildings.length) throw new Error('Overpass returned no buildings')
    console.log(`Baked OpenStreetMap: ${map.buildings.length} buildings, ${map.roads.length} roads.`)
  } catch (err) {
    const existing = (() => {
      try {
        return JSON.parse(readFileSync(new URL('../public/map/paphos.json', import.meta.url), 'utf8')).source
      } catch {}
    })()
    if (existing === 'osm') {
      console.error(`\nOverpass failed (${err.cause?.code ?? err.message}). Keeping the existing OpenStreetMap public/map/paphos.json untouched; try again later.\n`)
      process.exit(1)
    }
    map = proceduralMap()
    console.warn(
      `\nOverpass failed (${err.cause?.code ?? err.message}). Wrote the PROCEDURAL FALLBACK map (${map.buildings.length} buildings), ` +
        'marked source "procedural", so the page will not claim OpenStreetMap data.\n' +
        'To bake the real map later, make sure overpass-api.de answers and run: node scripts/bake-map.mjs\n',
    )
  }
  const out = new URL('../public/map/paphos.json', import.meta.url)
  mkdirSync(new URL('./', out), { recursive: true })
  writeFileSync(out, JSON.stringify(map))
  console.log(`${fileURLToPath(out)}: ${(JSON.stringify(map).length / 1024).toFixed(0)} KB`)
}
