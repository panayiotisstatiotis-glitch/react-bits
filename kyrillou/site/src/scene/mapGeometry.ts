import * as THREE from 'three'
import { centroid, type MapData } from './map.ts'
import { rng } from './textures.ts'

// Desaturated warm greys: the shop is the only saturated lit thing in the town.
const WALLS = ['#cfc8bc', '#c4bcae', '#bdb5a8', '#d6d0c6', '#b3ab9d', '#c9c1b3']
const BANDS = 4 // rows of the window texture; band 0 is dark, the others carry a few lit panes

/** Every building as one geometry: walls sliced per two floors with a window UV (4 panes per 16 x 6.4 m tile, one of BANDS lit-pattern bands per building), flat roofs. */
export function buildingGeometry(buildings: MapData['buildings'], skip: (c: [number, number]) => boolean) {
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const col: number[] = []
  const idx: number[] = []
  const r = rng(99)
  const tint = new THREE.Color()
  const v2 = (x: number, z: number) => new THREE.Vector2(x, z)
  for (const b of buildings) {
    const ring = b.poly.slice(0, -1)
    const c = centroid(ring)
    if (ring.length < 3 || skip(c)) continue
    tint.set(WALLS[Math.floor(r() * WALLS.length)]).multiplyScalar(0.85 + r() * 0.15)
    const off = r() * 16
    // about half of the buildings are dark; the rest pick one of the lit bands
    const band = r() < 0.5 ? 0 : 1 + Math.floor(r() * (BANDS - 1))
    let along = 0
    for (let i = 0; i < ring.length; i++) {
      let [ax, az] = ring[i]
      let [bx, bz] = ring[(i + 1) % ring.length]
      const len = Math.hypot(bx - ax, bz - az)
      if (len < 0.01) continue
      let nx = (bz - az) / len
      let nz = -(bx - ax) / len
      if (nx * ((ax + bx) / 2 - c[0]) + nz * ((az + bz) / 2 - c[1]) < 0) (nx = -nx), (nz = -nz)
      // wind the quad so its front faces outwards
      if (-(bz - az) * nx + (bx - ax) * nz < 0) [ax, az, bx, bz] = [bx, bz, ax, az]
      const u0 = (off + along) / 16
      const u1 = (off + along + len) / 16
      for (let y0 = 0; y0 < b.h - 0.01; y0 += 6.4) {
        const y1 = Math.min(b.h, y0 + 6.4)
        const base = pos.length / 3
        const v0 = band / BANDS
        const v1 = v0 + ((y1 - y0) / 6.4) / BANDS
        pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az)
        for (let k = 0; k < 4; k++) nor.push(nx, 0, nz), col.push(tint.r, tint.g, tint.b)
        uv.push(u0, v0, u1, v0, u1, v1, u0, v1)
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
      }
      along += len
    }
    // roof: triangulated, facing up, on the wall's margin of the window texture (no window)
    const base = pos.length / 3
    const tris = THREE.ShapeUtils.triangulateShape(ring.map((p) => v2(p[0], p[1])), [])
    for (const p of ring) {
      pos.push(p[0], b.h, p[1])
      nor.push(0, 1, 0)
      uv.push(0.004, 0.01)
      col.push(tint.r * 0.78, tint.g * 0.78, tint.b * 0.78)
    }
    for (const [i, j, k] of tris) {
      const up = (ring[j][0] - ring[i][0]) * (ring[k][1] - ring[i][1]) - (ring[j][1] - ring[i][1]) * (ring[k][0] - ring[i][0])
      // the cross product's y component is the negative of this expression
      idx.push(base + i, up > 0 ? base + k : base + j, up > 0 ? base + j : base + k)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeBoundingSphere()
  return g
}

/** Roads as flat ribbons just above the ground, one geometry (drawn double-sided: a line can run either way). */
export function roadGeometry(roads: MapData['roads']) {
  const pos: number[] = []
  const idx: number[] = []
  for (const road of roads) {
    const w = (/nikodimou|νικοδήμου/i.test(road.name ?? '') ? 9 : 6.5) / 2
    for (let i = 0; i < road.line.length - 1; i++) {
      const [ax, az] = road.line[i]
      const [bx, bz] = road.line[i + 1]
      const len = Math.hypot(bx - ax, bz - az)
      if (len < 0.01) continue
      const nx = ((bz - az) / len) * w
      const nz = (-(bx - ax) / len) * w
      const base = pos.length / 3
      pos.push(ax - nx, 0.06, az - nz, ax + nx, 0.06, az + nz, bx + nx, 0.06, bz + nz, bx - nx, 0.06, bz - nz)
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Window texture: BANDS tiles of 2 x 2 large panes; band 0 has none lit, the others about a quarter (the emissive map). */
export function windowTextures() {
  const mk = () => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 256 * BANDS
    return c
  }
  const albedo = mk()
  const glow = mk()
  const a = albedo.getContext('2d')!
  const e = glow.getContext('2d')!
  a.fillStyle = '#fff'
  a.fillRect(0, 0, 512, 256 * BANDS)
  e.fillStyle = '#000'
  e.fillRect(0, 0, 512, 256 * BANDS)
  const r = rng(17)
  for (let band = 0; band < BANDS; band++)
    for (let row = 0; row < 2; row++)
      for (let col = 0; col < 2; col++) {
        const x = col * 256 + 62
        const y = 256 * (BANDS - 1 - band) + row * 128 + 26 // canvas y grows down
        a.fillStyle = '#4b5667'
        a.fillRect(x, y, 132, 76)
        if (band > 0 && r() < 0.27) {
          e.fillStyle = '#ffcf94'
          e.fillRect(x, y, 132, 76)
        }
      }
  const tex = (c: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = THREE.RepeatWrapping
    t.anisotropy = 4
    return t
  }
  return { map: tex(albedo), emissiveMap: tex(glow) }
}
