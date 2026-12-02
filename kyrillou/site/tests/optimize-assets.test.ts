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
  const gen = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=duration=2:size=640x360:rate=24', '-pix_fmt', 'yuv420p', src])
  assert.equal(gen.status, 0, String(gen.stderr))
  const [mp4, webm, poster]: string[] = optimizeVideo(src, 'ambient', join(tmp, 'video'))
  for (const f of [mp4, webm, poster]) assert.ok(existsSync(f) && statSync(f).size > 0, f)
  const probe = (f: string) => spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,codec_type,height', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout
  assert.match(probe(mp4), /h264,video,720/)
  assert.doesNotMatch(probe(mp4), /audio/)
  assert.match(probe(webm), /vp9,video/)
})

/**
 * A synthetic raw model, front facing -z like `line`: a gold front plate, two separate lens grids
 * (own UV charts, mapped into the light disc of the atlas), a stray fleck chart inside the right
 * lens, a separate 2-triangle rivet chart on a light grey patch, and a temple strip running to +z.
 */
function fixtureData({ lens = [225, 222, 218], N = 256, lenses = 2 } = {}) {
  const rgb = Buffer.alloc(N * N * 3)
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const inLens = (x - 128) ** 2 + (y - 128) ** 2 < 60 ** 2
      const rivet = (x - 30) ** 2 + (y - 30) ** 2 < 5 ** 2
      rgb.set(inLens ? lens : rivet ? [200, 200, 200] : [190, 130, 30], (y * N + x) * 3)
    }
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = []
  const vert = (p: number[], n: number[], t: number[]) => (pos.push(...p), nrm.push(...n), uv.push(...t), pos.length / 3 - 1)
  const grid = (G: number, at: (u: number, v: number) => number[], map: (u: number, v: number) => number[]) => {
    const first = pos.length / 3
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) vert(at(i / G, j / G), [0, 0, -1], map(i / G, j / G))
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const a = first + j * (G + 1) + i
      idx.push(a, a + 1, a + G + 1, a + 1, a + G + 2, a + G + 1)
    }
  }
  grid(40, (u, v) => [-0.45 + 0.9 * u, 0.3 * (v - 0.5), 0], (u, v) => [0.7 + 0.25 * u, 0.7 + 0.25 * v]) // front plate: gold
  for (const cx of lenses === 2 ? [-0.25, 0.25] : [0.25]) grid(20, (u, v) => [cx - 0.15 + 0.3 * u, 0.12 * (v - 0.5), -0.001], (u, v) => [0.4 + 0.2 * u, 0.4 + 0.2 * v]) // lenses: inside the disc
  const f = [vert([0.25, 0, 0], [0, 0, -1], [0.35, 0.5]), vert([0.26, 0, 0], [0, 0, -1], [0.37, 0.5]), vert([0.25, 0.01, 0], [0, 0, -1], [0.35, 0.52])]
  idx.push(...f) // a stray light fleck inside the right lens: lens, unlike the rivet
  const r = [vert([0.4, 0.1, 0], [0, 0, -1], [0.1, 0.1]), vert([0.42, 0.1, 0], [0, 0, -1], [0.13, 0.1]), vert([0.4, 0.12, 0], [0, 0, -1], [0.1, 0.13]), vert([0.42, 0.12, 0], [0, 0, -1], [0.13, 0.13])]
  idx.push(r[0], r[1], r[2], r[1], r[3], r[2]) // rivet
  const t = [vert([0.45, 0, 0], [1, 0, 0], [0.9, 0.9]), vert([0.45, 0, 0.6], [1, 0, 0], [0.9, 0.9]), vert([0.45, 0.02, 0], [1, 0, 0], [0.9, 0.9]), vert([0.45, 0.02, 0.6], [1, 0, 0], [0.9, 0.9])]
  idx.push(t[0], t[1], t[2], t[1], t[3], t[2]) // temple
  return { rgb, N, pos, nrm, uv, idx, plateTris: 3200, lensTris: 800, fleck: idx.length / 3 - 6 - 2 - 1 }
}
const fixtureRule = { ...CLEAR, minTris: 100 } // each fixture lens chart has 800 triangles, the rivet 2

async function fixture(file: string, opts: { lens?: number[]; texture?: boolean; uv?: boolean; lenses?: number } = {}) {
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

test('lenses: the lens charts and the fleck inside them are lens; the rivet chart and the plate are not', async () => {
  const d = fixtureData()
  const m = await findLenses(await png(d), fixtureRule, mesh(d))
  const lens = (from: number, n: number) => Array.from(m.group.slice(from, from + n)).every((g: number) => g >= 0)
  const frame = (from: number, n: number) => Array.from(m.group.slice(from, from + n)).every((g: number) => g < 0)
  assert.ok(frame(0, d.plateTris), 'plate')
  assert.ok(lens(d.plateTris, 2 * d.lensTris), 'both lenses')
  assert.ok(lens(d.plateTris + 2 * d.lensTris, 1), 'fleck inside the lens')
  assert.ok(frame(m.group.length - 4, 4), 'rivet and temple')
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

test('model: orientation, width, centring, rebuilt lenses and size caps end to end', async () => {
  const raw = join(tmp, 'fx.raw.glb'), out = join(tmp, 'models')
  await fixture(raw)
  const sizes = await optimizeModel(raw, 'fx', out, CONFIG)
  assert.ok(sizes.model <= 1_500_000 && sizes['-low'] <= 400_000)
  assert.ok(sizes.coverage > 0.3, 'lenses found')
  for (const f of ['fx.glb', 'fx-low.glb']) {
    const doc = await readOut(join(out, f))
    const scene = doc.getRoot().listScenes()[0]
    const { min, max } = getBounds(scene)
    assert.ok(Math.abs(max[0] - min[0] - FRAME_WIDTH) < 0.02, `${f} width ${max[0] - min[0]}`)
    assert.ok(Math.abs(min[0] + max[0]) < 0.02 && Math.abs(min[1] + max[1]) < 0.02, `${f} centred`)
    assert.ok(Math.abs(max[2]) < 0.01 && min[2] < -0.5, `${f}: front at z=0 and temples towards -z (${min[2]}..${max[2]})`)
    const lensNode = doc.getRoot().listNodes().find((n) => n.getName() === 'lens')!
    const lb = getBounds(lensNode)
    assert.ok(lb.min[0] < -0.3 && lb.max[0] > 0.3, `${f}: a lens each side (${lb.min[0]}..${lb.max[0]})`)
    assert.ok(Math.abs(lb.max[2]) < 0.05 && lb.min[2] > -0.05, `${f}: the lenses sit in the front plane`)
    const lens = lensNode.getMesh()!.listPrimitives()[0]
    assert.equal(lens.getAttribute('COLOR_0'), null, 'clear lenses have no colours')
    // the frame no longer contains the lens triangles
    const frame = doc.getRoot().listMeshes().find((m) => m.getName() !== 'lens')!.listPrimitives()[0]
    assert.ok(frame.getIndices()!.getCount() / 3 < (fixtureData().idx.length / 3 - 2 * 800) * (f === 'fx.glb' ? 1 : 0.5))
  }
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
    assert.throws(() => optimizeVideo(join(tmp, 'x.mp4'), 'x', join(tmp, 'v')), /could not run ffmpeg.*install ffmpeg/)
  } finally {
    process.env.PATH = path
  }
})
