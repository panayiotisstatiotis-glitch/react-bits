// Pure map maths for the Find us dive: projection around the pin, height rules, street frame.
export type XZ = [x: number, z: number]
export type MapData = {
  /** 'osm' only when the data really came from OpenStreetMap; the credit line depends on it. */
  source: 'osm' | 'procedural'
  buildings: { poly: XZ[]; h: number }[]
  roads: { line: XZ[]; name?: string }[]
}

const PIN = { lat: 34.774459, lng: 32.418925 }
// Metres per degree at the pin's latitude (local equirectangular: well under a metre of error within 1 km).
const M_LAT = 110940
const M_LNG = 111320 * Math.cos((PIN.lat * Math.PI) / 180)

/** Metres from the pin; the pin is [0, 0] and north is -z (three.js looks down -z). */
export const project = (lat: number, lng: number): XZ => [
  (lng - PIN.lng) * M_LNG + 0, // + 0 turns -0 into 0
  -(lat - PIN.lat) * M_LAT + 0,
]

/** building:levels x 3.2 m, else height, else 6.4 m (two levels). */
export function buildingHeight(tags?: Record<string, string>): number {
  const levels = parseFloat(tags?.['building:levels'] ?? '')
  if (levels > 0) return levels * 3.2
  const h = parseFloat(tags?.height ?? '')
  return h > 0 ? h : 6.4
}

export const centroid = (poly: XZ[]): XZ => {
  let x = 0
  let z = 0
  for (const p of poly) (x += p[0]), (z += p[1])
  return [x / poly.length, z / poly.length]
}

/** The low tier keeps only what is near the pin. */
export const withinRadius = (m: MapData, r: number): MapData => ({
  ...m,
  buildings: m.buildings.filter((b) => Math.hypot(...centroid(b.poly)) <= r),
})

/**
 * Where the shop meets its street: the nearest point C on Nikodimou Mylona (else on any road), the
 * street's unit tangent t, the unit direction f from the shop to the street, and their distance.
 */
export function streetFrame(roads: MapData['roads']) {
  const named = roads.filter((r) => /nikodimou|νικοδήμου/i.test(r.name ?? ''))
  let best = { dist: Infinity, c: [0, 0] as XZ, t: [1, 0] as XZ }
  for (const r of named.length ? named : roads)
    for (let i = 0; i < r.line.length - 1; i++) {
      const [ax, az] = r.line[i]
      const [bx, bz] = r.line[i + 1]
      const dx = bx - ax
      const dz = bz - az
      const len = Math.hypot(dx, dz) || 1
      const u = Math.min(1, Math.max(0, -(ax * dx + az * dz) / (len * len)))
      const cx = ax + dx * u
      const cz = az + dz * u
      const dist = Math.hypot(cx, cz)
      if (dist < best.dist) best = { dist, c: [cx, cz], t: dx / len < 0 ? [-dx / len, -dz / len] : [dx / len, dz / len] }
    }
  const d = best.dist || 1
  // On the street itself (dist 0) face the side the tangent's normal points to.
  const f: XZ = best.dist > 0.01 ? [best.c[0] / d, best.c[1] / d] : [-best.t[1], best.t[0]]
  return { ...best, f }
}
