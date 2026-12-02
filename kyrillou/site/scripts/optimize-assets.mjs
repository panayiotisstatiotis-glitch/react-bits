// Usage: node scripts/optimize-assets.mjs [models|portraits|video|all]
// Reads assets-src/ (git-ignored) and writes public/models, public/img, public/video.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, getBounds, meshopt, prune, reorder, textureCompress, transformMesh, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { COVERAGE, FRAME_WIDTH, FRAMES } from './frames.config.mjs'

const ROOT = resolve(fileURLToPath(import.meta.url), '../..')
const SRC = join(ROOT, 'assets-src')
const OUT = join(ROOT, 'public')
const needs = (cond, msg) => {
  if (!cond) throw new Error(msg)
}
const mkdir = (d) => (mkdirSync(d, { recursive: true }), d)

/** Per tier: texture edge, first share of triangles kept, size cap in bytes. */
const TIERS = {
  '': { tex: 2048, ratio: 0.3, cap: 1_500_000 },
  '-low': { tex: 1024, ratio: 0.06, cap: 400_000 },
}
const MASK = 2048 // longest edge the base-colour atlas is sampled at
const UV_WEIGHT = 60

const hue = (r, g, b) => {
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b)
  if (!d) return 0
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return (h * 60 + 360) % 360
}

/**
 * The generator bakes the lenses into the frame mesh: they are UV charts (islands) of flat "lens"
 * colour, with speckle, shards left over in other charts, and on sunglasses a gradient that fades
 * into the frame colour. So classify per chart: a chart is a lens when enough of its triangles
 * (sampled at their UV centroid) pass `rule` and it has `minTris` triangles (rivets are smaller).
 * Inside a big lens chart's 3D box, any smaller chart and any single colour-passing triangle is
 * lens too (the shards).
 *
 * rule (frames.config.mjs): lum/sat [min, max] (0..1), optional hue [min, max] in degrees,
 * minShare (default 0.3) and minTris (default 1000).
 * Returns { group (per triangle: lens group id, -1 = frame), core (per triangle: 1 in a big lens
 * chart), owner (chart id per triangle), coverage (share of triangles that are lens), sample(u, v) -> [r, g, b] };
 * throws when the coverage is outside `coverage` (the rule missed the lenses or flooded the frame).
 */
export async function findLenses(baseColor, rule, { uv, indices, positions, size = MASK, coverage: range = COVERAGE } = {}) {
  needs(uv && indices && positions, 'findLenses needs the mesh UVs, indices and positions')
  const meta = await sharp(baseColor).metadata()
  const w = Math.min(size, meta.width), h = Math.max(1, Math.round((w * meta.height) / meta.width)) // keep the atlas aspect
  const { data } = await sharp(baseColor).resize(w, h).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const sample = (u, v) => {
    const i = (Math.min(h - 1, Math.max(0, Math.floor(v * h))) * w + Math.min(w - 1, Math.max(0, Math.floor(u * w)))) * 3
    return [data[i], data[i + 1], data[i + 2]]
  }
  const within = (v, [lo, hi]) => v >= lo && v <= hi
  const passes = (u, v) => {
    const [r, g, b] = sample(u, v)
    const mx = Math.max(r, g, b)
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    const sat = (mx - Math.min(r, g, b)) / (mx || 1)
    return within(lum, rule.lum) && within(sat, rule.sat) && (!rule.hue || within(hue(r, g, b), rule.hue))
  }
  // Charts = triangles connected through shared vertices (the mesh duplicates vertices at UV seams).
  const parent = new Int32Array(uv.length / 2).map((_, i) => i)
  const find = (a) => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]]
    return a
  }
  for (let t = 0; t < indices.length; t += 3)
    for (const k of [1, 2]) parent[find(indices[t + k])] = find(indices[t])
  const chart = new Map()
  const tris = indices.length / 3
  const owner = new Int32Array(tris)
  const pass = new Uint8Array(tris)
  for (let t = 0; t < tris; t++) {
    const [a, b, c] = [indices[3 * t], indices[3 * t + 1], indices[3 * t + 2]]
    const id = (owner[t] = find(a))
    const s = chart.get(id) ?? chart.set(id, { n: 0, pass: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }).get(id)
    s.n++
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) (s.min[k] = Math.min(s.min[k], positions[3 * v + k])), (s.max[k] = Math.max(s.max[k], positions[3 * v + k]))
    if ((pass[t] = passes((uv[2 * a] + uv[2 * b] + uv[2 * c]) / 3, (uv[2 * a + 1] + uv[2 * b + 1] + uv[2 * c + 1]) / 3) ? 1 : 0)) s.pass++
  }
  const minTris = rule.minTris ?? 1000
  const big = (s) => s.n >= minTris && s.pass / s.n >= (rule.minShare ?? 0.3)
  const bigLens = [...chart.entries()].filter(([, s]) => big(s))
  const near = 0.01
  /** id of the big lens chart whose box contains the centre of [min, max], or -1 */
  const boxOf = (min, max) =>
    bigLens.find(([, l]) => [0, 1, 2].every((k) => (min[k] + max[k]) / 2 >= l.min[k] - near && (min[k] + max[k]) / 2 <= l.max[k] + near))?.[0] ?? -1
  const group = new Int32Array(tris).fill(-1)
  const core = new Uint8Array(tris)
  for (let t = 0; t < tris; t++) {
    const s = chart.get(owner[t])
    if (big(s)) (group[t] = owner[t]), (core[t] = 1)
    else if (s.n < minTris) group[t] = boxOf(s.min, s.max)
    if (group[t] < 0 && pass[t]) {
      const c = [0, 1, 2].map((k) => (positions[3 * indices[3 * t] + k] + positions[3 * indices[3 * t + 1] + k] + positions[3 * indices[3 * t + 2] + k]) / 3)
      group[t] = boxOf(c, c)
    }
  }
  const coverage = group.reduce((n, g) => n + (g >= 0 ? 1 : 0), 0) / tris
  needs(
    coverage >= range[0] && coverage <= range[1],
    `lens detection covers ${(coverage * 100).toFixed(1)}% of the mesh (expected ${range[0] * 100}-${range[1] * 100}%): ` +
      `the lum/sat/hue rule ${JSON.stringify(rule)} does not match this frame's lens charts. Adjust it in scripts/frames.config.mjs.`,
  )
  return { group, core, owner, coverage, sample }
}

const rotY = (a) => [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1] // column-major
const scaleTranslate = (s, [x, y, z]) => [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, x, y, z, 1]
const mul = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((t, k) => t + a[(i % 4) + k * 4] * b[k + Math.floor(i / 4) * 4], 0))

/** Bake orientation, common width and centring into the vertices (frames.config.mjs documents the convention). */
function normalise(doc, rotateY) {
  const mesh = doc.getRoot().listMeshes()[0]
  const node = doc.getRoot().listNodes().find((n) => n.getMesh() === mesh)
  transformMesh(mesh, mul(rotY(rotateY), node.getWorldMatrix()))
  node.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  const { min, max } = getBounds(doc.getRoot().listScenes()[0])
  const s = FRAME_WIDTH / (max[0] - min[0])
  transformMesh(mesh, scaleTranslate(s, [-((min[0] + max[0]) / 2) * s, -((min[1] + max[1]) / 2) * s, -max[2] * s]))
}

const cross = (a, b) => a[0] * b[1] - a[1] * b[0]
/** Convex hull (monotone chain) of 2D points. */
function convexHull(pts) {
  const p = pts.map((q) => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const turn = (o, a, b) => cross([a[0] - o[0], a[1] - o[1]], [b[0] - o[0], b[1] - o[1]])
  const half = (list) => {
    const out = []
    for (const q of list) {
      while (out.length > 1 && turn(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop()
      out.push(q)
    }
    return out.slice(0, -1)
  }
  return half(p).concat(half([...p].reverse()))
}
/** Least squares z = c0 + c1 dx + c2 dy + c3 (dx^2 + dy^2): a gentle base curve through the lens points. */
function fitSurface(points, cx, cy) {
  const A = Array.from({ length: 4 }, () => new Array(5).fill(0))
  for (const [x, y, z] of points) {
    const dx = x - cx, dy = y - cy
    const row = [1, dx, dy, dx * dx + dy * dy, z]
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) A[i][j] += row[i] * row[j]
  }
  for (let i = 0; i < 4; i++) {
    const piv = A.slice(i).reduce((m, r, k) => (Math.abs(r[i]) > Math.abs(A[m][i]) ? k + i : m), i)
    ;[A[i], A[piv]] = [A[piv], A[i]]
    for (let r = 0; r < 4; r++) {
      if (r === i) continue
      const f = A[r][i] / A[i][i]
      for (let j = i; j < 5; j++) A[r][j] -= f * A[i][j]
    }
  }
  return A.map((r, i) => r[4] / r[i])
}

const RINGS = 5, SEGMENTS = 64, GRID = 256
const DEPTH = 0.08 // how far from the lens surface (units) a frame triangle still counts as the rim
const SHARD_TRIS = 200 // frame charts smaller than this never count as rim

/** Fill the xy-projected triangles ([ax, ay, bx, by, cx, cy]) into a GRID x GRID occupancy grid. */
function fillGrid(tris, x0, y0, cell) {
  const g = new Uint8Array(GRID * GRID)
  for (const [ax, ay, bx, by, cx, cy] of tris) {
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if (!d) continue
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / cell)), i1 = Math.min(GRID - 1, Math.ceil((Math.max(ax, bx, cx) - x0) / cell))
    const j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - y0) / cell)), j1 = Math.min(GRID - 1, Math.ceil((Math.max(ay, by, cy) - y0) / cell))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = x0 + (i + 0.5) * cell, y = y0 + (j + 0.5) * cell
        const l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d
        if (l1 >= 0 && l2 >= 0 && l1 + l2 <= 1) g[j * GRID + i] = 1
      }
  }
  return g
}
/** Morphological opening with a (2r+1) square: drops hairlines and specks, keeps solid areas. */
function open(g, r = 2) {
  const pass = (src, keepIfAll) => {
    const out = new Uint8Array(src.length)
    for (let j = 0; j < GRID; j++)
      for (let i = 0; i < GRID; i++) {
        let all = 1, any = 0
        for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
          const x = i + di, y = j + dj
          const v = x >= 0 && y >= 0 && x < GRID && y < GRID ? src[y * GRID + x] : 0
          all &= v, any |= v
        }
        out[j * GRID + i] = keepIfAll ? all : any
      }
    return out
  }
  return pass(pass(g, 1), 0)
}
/** Connected 4-neighbour regions of a grid after growing it 2 cells (to bridge hairline gaps): their areas in cells. */
function regions(g) {
  const grown = new Uint8Array(g.length)
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) if (g[j * GRID + i]) for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
    const x = i + di, y = j + dj
    if (x >= 0 && y >= 0 && x < GRID && y < GRID) grown[y * GRID + x] = 1
  }
  const seen = new Uint8Array(g.length), out = [], stack = []
  for (let s0 = 0; s0 < g.length; s0++) {
    if (!grown[s0] || seen[s0]) continue
    let n = 0
    stack.push(s0)
    seen[s0] = 1
    while (stack.length) {
      const q = stack.pop()
      n++
      for (const r of [q % GRID > 0 ? q - 1 : -1, q % GRID < GRID - 1 ? q + 1 : -1, q >= GRID ? q - GRID : -1, q < g.length - GRID ? q + GRID : -1])
        if (r >= 0 && grown[r] && !seen[r]) (seen[r] = 1), stack.push(r)
    }
    out.push(n)
  }
  return out.sort((x, y) => y - x)
}

/**
 * The generated lens surfaces are shredded (shards, lumps), so the glass is rebuilt instead of
 * cut out of the model: per lens, the convex outline of the big lens charts and a smooth fitted
 * surface. The outline is then clipped to the rim: along each direction it stops where the first
 * rim triangle (frame triangles at the lens depth) begins, so the glass never overshoots the
 * frame. Frame shards left inside the lens are removed. Tinted lenses get smoothed per-vertex colours
 * sampled from the model's lens texels. Adds a mesh named "lens" and removes the lens triangles from the
 * frame primitive. Fails loudly when a side does not look like exactly one convex lens.
 */
function replaceLenses(doc, { group, core, owner, sample }, tinted) {
  const root = doc.getRoot()
  const frame = root.listMeshes()[0].listPrimitives()[0]
  const pos = frame.getAttribute('POSITION'), uvs = frame.getAttribute('TEXCOORD_0'), idx = frame.getIndices().getArray()
  const P = (v) => pos.getElement(v, [])
  const tris = group.length
  const centroid = (t) => [0, 1, 2].map((k) => (P(idx[3 * t])[k] + P(idx[3 * t + 1])[k] + P(idx[3 * t + 2])[k]) / 3)
  const chartTris = new Map()
  for (let t = 0; t < tris; t++) chartTris.set(owner[t], (chartTris.get(owner[t]) ?? 0) + 1)
  // Vertices of the core lens charts, grouped per chart; tiny charts (nose pads) are dropped, then split left/right.
  const charts = new Map()
  for (let t = 0; t < tris; t++) if (core[t]) for (let k = 0; k < 3; k++) (charts.get(owner[t]) ?? charts.set(owner[t], new Set()).get(owner[t])).add(idx[3 * t + k])
  const info = [...charts.entries()].map(([id, set]) => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
    for (const v of set) P(v).forEach((c, k) => ((lo[k] = Math.min(lo[k], c)), (hi[k] = Math.max(hi[k], c))))
    return { id, set, size: Math.max(...hi.map((h, k) => h - lo[k])), x: (lo[0] + hi[0]) / 2 }
  })
  const biggest = Math.max(...info.map((c) => c.size))
  const sides = [0, 1].map(() => ({ ids: new Set(), verts: [] }))
  for (const c of info) if (c.size >= 0.3 * biggest) { const sd = sides[c.x < 0 ? 0 : 1]; sd.ids.add(c.id); sd.verts.push(...c.set) }
  needs(sides.every((s) => s.verts.length > 30), 'could not find a lens on both sides of the frame (check the lens rule in scripts/frames.config.mjs)')
  const drop = new Uint8Array(tris) // frame shards inside a lens
  for (const sd of sides) {
    const pts = sd.verts.map(P)
    const hull = convexHull(pts)
    const cx = hull.reduce((a, q) => a + q[0], 0) / hull.length, cy = hull.reduce((a, q) => a + q[1], 0) / hull.length
    needs(Math.abs(cx) > 0.05, `a lens centre at x=${cx.toFixed(3)} is not on one side of the frame: a stray lens chart was picked up`)
    const span = Math.max(...hull.map((q) => Math.hypot(q[0] - cx, q[1] - cy))) * 2.6, x0 = cx - span / 2, y0 = cy - span / 2, cell = span / GRID
    const c = fitSurface(pts, cx, cy)
    const surf = (x, y) => c[0] + c[1] * (x - cx) + c[2] * (y - cy) + c[3] * ((x - cx) ** 2 + (y - cy) ** 2)
    const xy = (t) => [0, 1, 2].flatMap((k) => P(idx[3 * t + k]).slice(0, 2))
    // The convex outline must be the lens: its area is close to the area of the lens charts.
    const union = fillGrid([...Array(tris).keys()].filter((t) => core[t] && sd.ids.has(owner[t])).map(xy), x0, y0, cell)
    const unionArea = union.reduce((n, v) => n + v, 0) * cell * cell
    const hullArea = Math.abs(hull.reduce((a, q, i) => a + cross(q, hull[(i + 1) % hull.length]), 0)) / 2
    needs(hullArea <= 1.35 * unionArea, `the lens outline is concave: its convex hull (${hullArea.toFixed(4)}) is ${(hullArea / unionArea).toFixed(2)}x the area of the lens charts (${unionArea.toFixed(4)}); a convex rebuild would over-fill it`)
    const parts = regions(union)
    needs(parts.length === 1 || parts[1] < 0.15 * parts[0], `found ${parts.filter((n) => n >= 0.15 * parts[0]).length} separate lens regions on one side, expected exactly one lens per side`)
    // Rim: frame triangles at the lens depth, ignoring shards.
    const rimTris = []
    for (let t = 0; t < tris; t++) {
      if (group[t] >= 0 || chartTris.get(owner[t]) < SHARD_TRIS) continue
      const m = centroid(t)
      if (Math.abs(m[2] - surf(m[0], m[1])) < DEPTH) rimTris.push(xy(t))
    }
    const rim = open(fillGrid(rimTris, x0, y0, cell)) // solid rim only: loose rim bits and shards do not clip the glass
    const at = (x, y) => {
      const i = Math.floor((x - x0) / cell), j = Math.floor((y - y0) / cell)
      return i >= 0 && j >= 0 && i < GRID && j < GRID && rim[j * GRID + i]
    }
    let R = Array.from({ length: SEGMENTS }, (_, k) => {
      const a = (k / SEGMENTS) * Math.PI * 2, d = [Math.cos(a), Math.sin(a)]
      let R0 = 0 // radius of the hull along this direction (convex: the farthest valid hit)
      for (let e = 0; e < hull.length; e++) {
        const p = [hull[e][0] - cx, hull[e][1] - cy], q = hull[(e + 1) % hull.length], ed = [q[0] - hull[e][0], q[1] - hull[e][1]]
        const den = cross(d, ed)
        if (!den) continue
        const tt = cross(p, ed) / den, u = cross(p, d) / den
        if (tt > 0 && u >= 0 && u <= 1) R0 = Math.max(R0, tt)
      }
      for (let r = 0.5 * R0; r <= R0; r += cell / 2) if (at(cx + d[0] * r, cy + d[1] * r)) return r + cell // stop one cell under the rim: no gap to see through
      return R0
    })
    R = R.map((_, k) => [-2, -1, 0, 1, 2].map((o) => R[(k + o + SEGMENTS) % SEGMENTS]).sort((x, y) => x - y)[2]) // median: drops spikes
    const area = R.reduce((a, r, k) => a + 0.5 * r * R[(k + 1) % SEGMENTS] * Math.sin((Math.PI * 2) / SEGMENTS), 0)
    needs(area >= 0.5 * unionArea, `the lens clipped to the rim (${area.toFixed(4)}) is much smaller than its charts (${unionArea.toFixed(4)}): the rim detection is off for this frame`)
    Object.assign(sd, { cx, cy, c, R, pts })
    for (let t = 0; t < tris; t++) {
      if (group[t] >= 0) continue
      const m = centroid(t), k = Math.round((Math.atan2(m[1] - cy, m[0] - cx) / (Math.PI * 2)) * SEGMENTS + SEGMENTS) % SEGMENTS
      // a frame triangle inside the glass outline that is not part of the solid rim is a shard
      const rr = Math.hypot(m[0] - cx, m[1] - cy), near = Math.abs(m[2] - surf(m[0], m[1])) < DEPTH
      if (rr < R[k] && near && !at(m[0], m[1])) drop[t] = 1
      else if (rr < 1.12 * R[k] && near && chartTris.get(owner[t]) < SHARD_TRIS) drop[t] = 1 // shards just outside the glass edge)
    }
  }
  const position = [], normal = [], color = [], index = []
  for (const { verts, cx, cy, c, R, pts } of sides) {
    const base = position.length / 3
    for (let i = 0; i <= SEGMENTS * RINGS; i++) {
      const ring = i === 0 ? 0 : Math.ceil(i / SEGMENTS), k = i === 0 ? 0 : (i - 1) % SEGMENTS, a = (k / SEGMENTS) * Math.PI * 2
      const r = (ring / RINGS) * R[k]
      const dx = Math.cos(a) * r, dy = Math.sin(a) * r
      position.push(cx + dx, cy + dy, c[0] + c[1] * dx + c[2] * dy + c[3] * (dx * dx + dy * dy))
      const n = [-(c[1] + 2 * c[3] * dx), -(c[2] + 2 * c[3] * dy), 1], len = Math.hypot(...n)
      normal.push(n[0] / len, n[1] / len, n[2] / len)
      if (tinted) {
        // median colour of the 25 nearest lens vertices: smooth, keeps the gradient
        const near = pts.map((q, j) => [(q[0] - cx - dx) ** 2 + (q[1] - cy - dy) ** 2, j]).sort((x, y) => x[0] - y[0]).slice(0, 25)
        const texels = near.map(([, j]) => sample(...uvs.getElement(verts[j], [])))
        const rgb = [0, 1, 2].map((m) => texels.map((t) => t[m]).sort((x, y) => x - y)[12]) // per-channel median: edge texels that are frame colour are outliers
        color.push(...rgb.map((ch) => Math.round((ch / 255) ** 2.2 * 255))) // sRGB texels -> linear vertex colour
      }
    }
    for (let i = 1; i <= SEGMENTS; i++) index.push(base, base + i, base + 1 + (i % SEGMENTS)) // centre fan, CCW seen from +z
    for (let ring = 1; ring < RINGS; ring++)
      for (let i = 0; i < SEGMENTS; i++) {
        const a = base + 1 + (ring - 1) * SEGMENTS + i, b = base + 1 + (ring - 1) * SEGMENTS + ((i + 1) % SEGMENTS)
        index.push(a, a + SEGMENTS, b, b, a + SEGMENTS, b + SEGMENTS)
      }
  }
  const buffer = root.listBuffers()[0]
  const acc = (type, arr, normalized = false) => doc.createAccessor().setType(type).setArray(arr).setNormalized(normalized).setBuffer(buffer)
  const lens = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(position))).setAttribute('NORMAL', acc('VEC3', new Float32Array(normal))).setIndices(acc('SCALAR', new Uint32Array(index)))
  if (tinted) lens.setAttribute('COLOR_0', acc('VEC3', Uint8Array.from(color), true))
  const mesh = doc.createMesh('lens').addPrimitive(lens)
  const node = doc.createNode('lens').setMesh(mesh)
  root.listScenes()[0].addChild(node)
  // Frame: everything that is not lens, minus the shards inside the lens.
  const keep = []
  for (let t = 0; t < tris; t++) if (group[t] < 0 && !drop[t]) keep.push(idx[3 * t], idx[3 * t + 1], idx[3 * t + 2])
  frame.getIndices().setArray(Uint32Array.from(keep))
}

/** Simplify keeping the UVs as weighted attributes (the frame texture is sampled by UV). Needs a welded, indexed mesh. */
const simplifyKeepingUVs = (ratio, weight = UV_WEIGHT) => (doc) => {
  for (const prim of doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) {
    const index = prim.getIndices(), pos = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_0')
    if (!uv) continue // the generated lens is already minimal
    const target = Math.floor((index.getCount() * ratio) / 3) * 3
    const [out] = MeshoptSimplifier.simplifyWithAttributes(
      new Uint32Array(index.getArray()), new Float32Array(pos.getArray()), 3, new Float32Array(uv.getArray()), 2, [weight, weight], null, target, 0.05, ['Permissive'],
    )
    index.setArray(out)
  }
}

export async function optimizeModel(rawGlb, id, outDir = join(OUT, 'models'), config = FRAMES[id]) {
  needs(config, `no entry for "${id}" in scripts/frames.config.mjs (rotateY and lens rule)`)
  mkdir(outDir)
  await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
  const written = {}
  let lenses
  for (const [suffix, { tex, ratio, cap }] of Object.entries(TIERS)) {
    let file, size, r = ratio
    for (let attempt = 0; attempt < 8; attempt++, r *= 0.85) {
      const doc = await io.read(rawGlb)
      const root = doc.getRoot()
      needs(root.listMeshes().length === 1, `${id}: expected exactly one mesh`)
      const prims = root.listMeshes()[0].listPrimitives()
      needs(prims.length === 1, `${id}: expected a single primitive`)
      const prim = prims[0]
      needs(prim.getIndices() && prim.getAttribute('TEXCOORD_0') && prim.getAttribute('POSITION'), `${id}: mesh needs indices, POSITION and TEXCOORD_0`)
      const base = root.listMaterials()[0]?.getBaseColorTexture()
      needs(base, `${id}: material 0 has no baseColor texture, so the lenses cannot be located`)
      if (!lenses) {
        lenses = await findLenses(base.getImage(), config.lens, {
          uv: prim.getAttribute('TEXCOORD_0').getArray(),
          indices: prim.getIndices().getArray(),
          positions: prim.getAttribute('POSITION').getArray(),
          coverage: config.coverage,
        })
        written.coverage = lenses.coverage
      }
      normalise(doc, config.rotateY)
      replaceLenses(doc, lenses, config.lens.mode === 'tinted')
      await doc.transform(
        dedup(),
        weld(),
        simplifyKeepingUVs(r),
        textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [tex, tex], quality: 80 }),
        prune(),
        reorder({ encoder: MeshoptEncoder }),
        meshopt({ encoder: MeshoptEncoder, level: 'high' }),
      )
      file = join(outDir, `${id}${suffix}.glb`)
      await io.write(file, doc)
      size = statSync(file).size
      if (size <= cap) break
    }
    needs(size <= cap, `${id}${suffix}.glb is ${size} bytes, over the ${cap} cap even after simplifying harder`)
    written[suffix || 'model'] = size
  }
  return written
}

export const PORTRAIT_WIDTHS = [480, 960, 1600]

/** One source image -> `<name>-<w>.avif|webp` for each width. Never upscales. */
export async function optimizePortrait(src, name, outDir = join(OUT, 'img')) {
  mkdir(outDir)
  const files = []
  for (const w of PORTRAIT_WIDTHS) {
    for (const fmt of ['avif', 'webp']) {
      const file = join(outDir, `${name}-${w}.${fmt}`)
      await sharp(src).resize({ width: w, withoutEnlargement: true })[fmt]({ quality: fmt === 'avif' ? 50 : 72 }).toFile(file)
      files.push(file)
    }
  }
  return files
}

const ffmpeg = (...args) => {
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', ...args], { encoding: 'utf8' })
  if (r.error) throw new Error(`could not run ffmpeg (${r.error.code ?? r.error.message}): install ffmpeg and make sure it is on PATH`)
  if (r.status !== 0) throw new Error(`ffmpeg failed (exit ${r.status}): ${r.stderr}`)
}

const LOOP_FADE = 1 // seconds of the end crossfaded into the start

function duration(src) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], { encoding: 'utf8' })
  if (r.error) throw new Error(`could not run ffprobe (${r.error.code ?? r.error.message}): install ffmpeg and make sure it is on PATH`)
  const d = Number(r.stdout)
  needs(r.status === 0 && d > 3 * LOOP_FADE, `cannot read a usable duration from ${src} (need more than ${3 * LOOP_FADE}s)`)
  return d
}

/**
 * Silent ambient clip -> seamless loop -> H.264 MP4 + VP9 WebM (720p, faststart) + WebP poster.
 * Loop: play from t=FADE to the end, then crossfade into the first FADE seconds; that ends at t=FADE,
 * exactly where the clip starts, so the loop point has no cut. Result is FADE seconds shorter.
 */
export function optimizeVideo(src, name = 'ambient', outDir = join(OUT, 'video')) {
  mkdir(outDir)
  const d = duration(src), x = LOOP_FADE
  const graph = `[0:v]scale=-2:720,fps=24,split[p][q];[p]trim=${x}:${d},setpts=PTS-STARTPTS[a];[q]trim=0:${x},setpts=PTS-STARTPTS[b];[a][b]xfade=transition=fade:duration=${x}:offset=${(d - 2 * x).toFixed(3)},format=yuv420p[v]`
  const map = ['-filter_complex', graph, '-map', '[v]', '-an']
  ffmpeg('-i', src, ...map, '-c:v', 'libx264', '-crf', '30', '-preset', 'slow', '-movflags', '+faststart', join(outDir, `${name}.mp4`))
  ffmpeg('-i', src, ...map, '-c:v', 'libvpx-vp9', '-crf', '40', '-b:v', '0', '-row-mt', '1', join(outDir, `${name}.webm`))
  ffmpeg('-i', join(outDir, `${name}.mp4`), '-frames:v', '1', '-c:v', 'libwebp', '-quality', '75', join(outDir, `${name}-poster.webp`))
  return ['mp4', 'webm'].map((e) => join(outDir, `${name}.${e}`)).concat(join(outDir, `${name}-poster.webp`))
}

const list = (dir, ext) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(ext)) : [])

const KINDS = {
  models: { dir: 'models', ext: '.raw.glb', run: (f, id) => optimizeModel(f, id) },
  portraits: { dir: 'portraits', ext: '.png', run: (f, id) => optimizePortrait(f, id) },
  video: { dir: 'video', ext: '.mp4', run: (f, id) => optimizeVideo(f, id) },
}

/** CLI: [models|portraits|video|all] [ids...]. Throws on unknown arguments or when nothing was found. */
export async function main(args) {
  const [what = 'all', ...ids] = args
  needs(what === 'all' || KINDS[what], `unknown argument "${what}". Usage: node scripts/optimize-assets.mjs [models|portraits|video|all] [ids...]`)
  let done = 0
  for (const [kind, { dir, ext, run }] of Object.entries(KINDS)) {
    if (what !== 'all' && what !== kind) continue
    const files = list(join(SRC, dir), ext).filter((f) => !ids.length || ids.includes(basename(f, ext)))
    needs(what === 'all' || files.length, `nothing to do: no *${ext} ${ids.length ? `for ${ids.join(', ')} ` : ''}in ${join(SRC, dir)}`)
    for (const f of files) {
      const id = basename(f, ext)
      const out = await run(join(SRC, dir, f), id)
      console.log(kind, id, JSON.stringify(out, (k, v) => (Array.isArray(v) ? v.map((x) => basename(String(x))) : v)))
      done++
    }
  }
  needs(done, `nothing to do: assets-src/ has no models, portraits or video (${SRC})`)
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(`optimize-assets: ${e.message}`)
    process.exit(1)
  })
}
