import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { getBounds } from '@gltf-transform/functions'
import { MeshoptDecoder } from 'meshoptimizer'
// @ts-expect-error plain .mjs script, no types
import { findLenses, main, optimizeModel, optimizePortrait, optimizeVideo, PORTRAIT_WIDTHS } from '../scripts/optimize-assets.mjs'
// @ts-expect-error plain .mjs config, no types
import { FRAME_WIDTH } from '../scripts/frames.config.mjs'

const CLEAR = { lum: [0.6, 1], sat: [0, 0.14], minShare: 0.3, minTris: 1000 }
const tmp = mkdtempSync(join(tmpdir(), 'optimize-'))
test.after(() => rmSync(tmp, { recursive: true, force: true }))

test('portrait: AVIF and WebP at 480/960/1600w, no upscaling', async () => {
  const src = join(tmp, 'sample.png')
  await sharp({ create: { width: 1200, height: 1500, channels: 3, background: '#b08d57' } }).png().toFile(src)
  const files: string[] = await optimizePortrait(src, 'sample', join(tmp, 'img'))
  assert.equal(files.length, PORTRAIT_WIDTHS.length * 2)
  for (const f of files) {
    const w = Number(f.match(/-(\d+)\./)![1])
    assert.equal((await sharp(f).metadata()).width, Math.min(w, 1200), f)
  }
})

test('video: H.264 MP4, WebM and a poster, silent', () => {
  const src = join(tmp, 'sample.mp4')
  const gen = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=duration=5:size=640x360:rate=24', '-pix_fmt', 'yuv420p', src])
  assert.equal(gen.status, 0, String(gen.stderr))
  const [mp4, webm, poster]: string[] = optimizeVideo(src, 'ambient', join(tmp, 'video'))
  for (const f of [mp4, webm, poster]) assert.ok(existsSync(f) && statSync(f).size > 0, f)
  const probe = (f: string) => spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,codec_type,height', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout
  assert.match(probe(mp4), /h264,video,720/)
  const dur = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4], { encoding: 'utf8' }).stdout
  assert.ok(Math.abs(Number(dur) - 4) < 0.15, `5 s source minus the 1 s loop crossfade, got ${dur}`)
  assert.doesNotMatch(probe(mp4), /audio/)
  assert.match(probe(webm), /vp9,video/)
})

type Shape = 'teardrop' | 'star'
/** Lens opening radius at angle a: a rounded teardrop (convex) or a deep 5-lobed star (concave). */
const radius = (shape: Shape, a: number) => (shape === 'teardrop' ? 0.14 * (1 + 0.35 * Math.max(0, Math.cos(a - 0.6)) ** 2) : 0.12 * (1 + 0.8 * Math.cos(5 * a)))
const SEG = 64
const LX = 0.25 // lens centres at +-LX
const OVERSHOOT = 1.15 // the raw lens surface is 15% bigger than the rim opening, like the generated ones

/**
 * A synthetic raw model, front facing -z like `line`: per lens a rim ring (gold frame chart) around a
 * non-rectangular opening, with the lens (own UV chart, light disc of the atlas) behind it overshooting
 * the opening; a stray fleck chart inside the right lens; a rivet chart; a temple strip running to +z.
 * `stray` adds a second big light chart beside the right lens.
 */
function fixtureData({ lens = [225, 222, 218], N = 256, lenses = 2, shape = 'teardrop' as Shape, stray = false } = {}) {
  const rgb = Buffer.alloc(N * N * 3)
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const inLens = (x - 128) ** 2 + (y - 128) ** 2 < 60 ** 2
      const rivet = (x - 30) ** 2 + (y - 30) ** 2 < 5 ** 2
      rgb.set(inLens ? lens : rivet ? [200, 200, 200] : [190, 130, 30], (y * N + x) * 3)
    }
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = []
  const vert = (p: number[], n: number[], t: number[]) => (pos.push(...p), nrm.push(...n), uv.push(...t), pos.length / 3 - 1)
  /** Polar grid around (cx, 0): ring i of `rings` is at radius rOf(a, i / rings); UV from map. */
  const polar = (cx: number, z: number, rings: number, rOf: (a: number, f: number) => number, map: (f: number, a: number) => number[]) => {
    const first = pos.length / 3
    for (let r = 0; r <= rings; r++)
      for (let k = 0; k < SEG; k++) {
        const a = (k / SEG) * 2 * Math.PI, f = r / rings
        vert([cx + Math.cos(a) * rOf(a, f), Math.sin(a) * rOf(a, f), z], [0, 0, -1], map(f, a))
      }
    for (let r = 0; r < rings; r++)
      for (let k = 0; k < SEG; k++) {
        const a = first + r * SEG + k, b = first + r * SEG + ((k + 1) % SEG)
        idx.push(a, a + SEG, b, b, a + SEG, b + SEG)
      }
  }
  const lensUV = (f: number, a: number) => [0.4 + 0.2 * (0.5 + 0.5 * f * Math.cos(a)), 0.4 + 0.2 * (0.5 + 0.5 * f * Math.sin(a))]
  const goldUV = (f: number, a: number) => [0.7 + 0.25 * (0.5 + 0.5 * f * Math.cos(a)), 0.7 + 0.25 * (0.5 + 0.5 * f * Math.sin(a))]
  const cxs = lenses === 2 ? [-LX, LX] : [LX]
  // Lens fans first, then rim rings (inner edge = the opening, outer = 1.4x + 0.03), then the small pieces.
  for (const cx of cxs) polar(cx, 0.01, 12, (a, f) => radius(shape, a) * OVERSHOOT * f, lensUV)
  const lensTris = cxs.length * 12 * SEG * 2
  for (const cx of cxs) polar(cx, 0, 12, (a, f) => radius(shape, a) * (1 + f * 0.4) + f * 0.03, goldUV)
  if (stray) polar(0.62, 0.01, 6, (_a, f) => 0.1 * f, lensUV)
  const f = [vert([LX, 0, 0.005], [0, 0, -1], [0.35, 0.5]), vert([LX + 0.01, 0, 0.005], [0, 0, -1], [0.37, 0.5]), vert([LX, 0.01, 0.005], [0, 0, -1], [0.35, 0.52])]
  idx.push(...f) // a stray light fleck inside the right lens: lens, unlike the rivet
  const r = [vert([0.4, 0.3, 0], [0, 0, -1], [0.1, 0.1]), vert([0.42, 0.3, 0], [0, 0, -1], [0.13, 0.1]), vert([0.4, 0.32, 0], [0, 0, -1], [0.1, 0.13]), vert([0.42, 0.32, 0], [0, 0, -1], [0.13, 0.13])]
  idx.push(r[0], r[1], r[2], r[1], r[3], r[2]) // rivet
  const t = [vert([0.45, 0, 0], [1, 0, 0], [0.9, 0.9]), vert([0.45, 0, 0.6], [1, 0, 0], [0.9, 0.9]), vert([0.45, 0.02, 0], [1, 0, 0], [0.9, 0.9]), vert([0.45, 0.02, 0.6], [1, 0, 0], [0.9, 0.9])]
  idx.push(t[0], t[1], t[2], t[1], t[3], t[2]) // temple
  return { rgb, N, pos, nrm, uv, idx, lensTris, cxs }
}
const fixtureRule = { ...CLEAR, minTris: 100 } // each fixture lens chart has 1,536 triangles, the rivet 2

async function fixture(file: string, opts: Parameters<typeof fixtureData>[0] & { texture?: boolean; uv?: boolean } = {}) {
  const d = fixtureData(opts)
  const doc = new Document()
  const buf = doc.createBuffer()
  const acc = (type: 'VEC2' | 'VEC3' | 'SCALAR', arr: Float32Array | Uint32Array) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf)
  const prim = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(d.pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(d.nrm))).setIndices(acc('SCALAR', new Uint32Array(d.idx)))
  if (opts.uv !== false) prim.setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(d.uv)))
  const mat = doc.createMaterial()
  if (opts.texture !== false) mat.setBaseColorTexture(doc.createTexture().setMimeType('image/png').setImage(await sharp(d.rgb, { raw: { width: d.N, height: d.N, channels: 3 } }).png().toBuffer()))
  prim.setMaterial(mat)
  doc.createScene().addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(prim)))
  await new NodeIO().write(file, doc)
}
const CONFIG = { rotateY: Math.PI, lens: fixtureRule }

const png = (d: ReturnType<typeof fixtureData>) => sharp(d.rgb, { raw: { width: d.N, height: d.N, channels: 3 } }).png().toBuffer()
const mesh = (d: ReturnType<typeof fixtureData>) => ({ positions: new Float32Array(d.pos), uv: new Float32Array(d.uv), indices: new Uint32Array(d.idx) })

test('lenses: the lens charts and the fleck inside them are lens; the rim, rivet and temple are not', async () => {
  const d = fixtureData()
  const m = await findLenses(await png(d), fixtureRule, mesh(d))
  const slice = (from: number, n: number) => Array.from(m.group.slice(from, from + n))
  assert.ok(slice(0, d.lensTris).every((g: number) => g >= 0), 'both lenses')
  assert.ok(slice(d.lensTris, m.group.length - d.lensTris - 1 - 2 - 2).every((g: number) => g < 0), 'rim rings')
  assert.ok(slice(m.group.length - 5, 1).every((g: number) => g >= 0), 'fleck inside the lens')
  assert.ok(slice(m.group.length - 4, 4).every((g: number) => g < 0), 'rivet and temple')
  assert.ok(m.coverage > 0.3 && m.coverage < 0.6, String(m.coverage))
})

test('lenses: dark lenses against the clear rule fail loudly instead of finding nothing', async () => {
  const d = fixtureData({ lens: [30, 30, 30] })
  await assert.rejects(findLenses(await png(d), fixtureRule, mesh(d)), /covers 0\.0% of the mesh.*frames\.config\.mjs/)
  const tinted = { lum: [0.05, 0.3], sat: [0, 0.1], minShare: 0.3, minTris: 100 } // a per-frame rule and range find them
  assert.ok((await findLenses(await png(d), tinted, mesh(d))).coverage > 0.3)
})

test('lenses: a non-square atlas is sampled by UV, not stretched', async () => {
  const d = fixtureData()
  const wide = await sharp(await png(d)).resize(512, 256, { fit: 'fill' }).png().toBuffer()
  assert.ok((await findLenses(wide, fixtureRule, mesh(d))).coverage > 0.3)
})

const readOut = async (file: string) => {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  await MeshoptDecoder.ready
  return io.read(file)
}

test('model: orientation, width, centring, size caps; the rebuilt teardrop lenses fit inside the rim (not the 15% bigger raw lens)', async () => {
  const raw = join(tmp, 'fx.raw.glb'), out = join(tmp, 'models')
  await fixture(raw)
  const sizes = await optimizeModel(raw, 'fx', out, CONFIG)
  assert.ok(sizes.model <= 1_500_000 && sizes['-low'] <= 400_000)
  assert.ok(sizes.coverage > 0.3, 'lenses found')
  const d = fixtureData()
  const xs = d.pos.filter((_, i) => i % 3 === 0), s = FRAME_WIDTH / (Math.max(...xs) - Math.min(...xs)) // the model is scaled to the common width
  const o = Array.from({ length: SEG }, (_, k) => [Math.cos((k / SEG) * 2 * Math.PI) * radius('teardrop', (k / SEG) * 2 * Math.PI), Math.sin((k / SEG) * 2 * Math.PI) * radius('teardrop', (k / SEG) * 2 * Math.PI)])
  const w = (Math.max(...o.map((p) => p[0])) - Math.min(...o.map((p) => p[0])) + 2 * LX) * s // both lenses, opening size (the rim's inner edge)
  const h = (Math.max(...o.map((p) => p[1])) - Math.min(...o.map((p) => p[1]))) * s
  for (const f of ['fx.glb', 'fx-low.glb']) {
    const doc = await readOut(join(out, f))
    const { min, max } = getBounds(doc.getRoot().listScenes()[0])
    assert.ok(Math.abs(max[0] - min[0] - FRAME_WIDTH) < 0.02, `${f} width ${max[0] - min[0]}`)
    assert.ok(Math.abs(min[0] + max[0]) < 0.02 && Math.abs(min[1] + max[1]) < (f === "fx.glb" ? 0.02 : 0.12), `${f} centred ${min} ${max}`)
    assert.ok(Math.abs(max[2]) < 0.01 && min[2] < -0.5, `${f}: front at z=0 and temples towards -z (${min[2]}..${max[2]})`)
    const lensNode = doc.getRoot().listNodes().find((n) => n.getName() === 'lens')!
    const lb = getBounds(lensNode)
    // within the opening (never the 1.15x raw lens) and not much smaller
    assert.ok(lb.max[0] - lb.min[0] <= w * 1.03 && lb.max[0] - lb.min[0] >= w * 0.93, `${f}: lens width ${lb.max[0] - lb.min[0]} vs opening ${w}`)
    assert.ok(lb.max[1] - lb.min[1] <= h * 1.03 && lb.max[1] - lb.min[1] >= h * 0.93, `${f}: lens height ${lb.max[1] - lb.min[1]} vs opening ${h}`)
    assert.ok(Math.abs(lb.max[2]) < 0.05 && lb.min[2] > -0.05, `${f}: the lenses sit in the front plane`)
    assert.equal(lensNode.getMesh()!.listPrimitives()[0].getAttribute('COLOR_0'), null, 'clear lenses have no colours')
    // the frame no longer contains the lens triangles
    const frame = doc.getRoot().listMeshes().find((m) => m.getName() !== 'lens')!.listPrimitives()[0]
    assert.ok(frame.getIndices()!.getCount() / 3 < (d.idx.length / 3 - d.lensTris) * (f === 'fx.glb' ? 1 : 0.5))
  }
})

test('model: a concave lens and a stray big lens chart fail loudly instead of a wrong lens', async () => {
  const raw = join(tmp, 'bad2.raw.glb')
  await fixture(raw, { shape: 'star' })
  await assert.rejects(optimizeModel(raw, 'bad2', join(tmp, 'm3'), CONFIG), /lens outline is concave/)
  await fixture(raw, { stray: true })
  await assert.rejects(optimizeModel(raw, 'bad2', join(tmp, 'm3'), CONFIG), /separate lens regions on one side/)
})

test('model: tinted lenses get smooth vertex colours from the model', async () => {
  const raw = join(tmp, 'tint.raw.glb'), out = join(tmp, 'tinted')
  await fixture(raw, { lens: [120, 150, 90] })
  await optimizeModel(raw, 'tint', out, { rotateY: Math.PI, lens: { mode: 'tinted', lum: [0.3, 0.7], sat: [0.1, 0.5], minShare: 0.3, minTris: 100 } })
  const doc = await readOut(join(out, 'tint.glb'))
  const colors = doc.getRoot().listNodes().find((n) => n.getName() === 'lens')!.getMesh()!.listPrimitives()[0].getAttribute('COLOR_0')!
  const c = colors.getElement(0, []) // normalised linear: ((120/255)^2.2, (150/255)^2.2, (90/255)^2.2)
  assert.ok(Math.abs(c[0] - 0.19) < 0.05 && Math.abs(c[1] - 0.31) < 0.05 && Math.abs(c[2] - 0.1) < 0.05, c.join())
})

test('model: dark lenses, a single lens, a missing texture and missing UVs each fail with a clear message', async () => {
  const raw = join(tmp, 'bad.raw.glb')
  await fixture(raw, { lens: [30, 30, 30] })
  await assert.rejects(optimizeModel(raw, 'bad', join(tmp, 'm2'), CONFIG), /lens detection covers .*frames\.config\.mjs/)
  await fixture(raw, { lenses: 1 })
  await assert.rejects(optimizeModel(raw, 'bad', join(tmp, 'm2'), CONFIG), /lens on both sides/)
  await fixture(raw, { texture: false })
  await assert.rejects(optimizeModel(raw, 'bad', join(tmp, 'm2'), CONFIG), /no baseColor texture/)
  await fixture(raw, { uv: false })
  await assert.rejects(optimizeModel(raw, 'bad', join(tmp, 'm2'), CONFIG), /TEXCOORD_0/)
  await assert.rejects(optimizeModel(raw, 'unknown-frame', join(tmp, 'm2')), /frames\.config\.mjs/)
})

test('cli: unknown arguments and empty sources fail instead of doing nothing', async () => {
  await assert.rejects(main(['bogus']), /unknown argument "bogus"/)
  await assert.rejects(main(['models', 'no-such-frame']), /nothing to do/)
})

test('video: a missing ffmpeg is reported as such', () => {
  const path = process.env.PATH
  process.env.PATH = ''
  try {
    assert.throws(() => optimizeVideo(join(tmp, 'x.mp4'), 'x', join(tmp, 'v')), /could not run ff(mpeg|probe).*install ffmpeg/)
  } finally {
    process.env.PATH = path
  }
})
