// Usage: node scripts/optimize-assets.mjs [models|portraits|video|all]
// Reads assets-src/ (git-ignored) and writes public/models, public/img, public/video.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, reorder, textureCompress, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const ROOT = resolve(fileURLToPath(import.meta.url), '../..')
const SRC = join(ROOT, 'assets-src')
const OUT = join(ROOT, 'public')
const mkdir = (d) => (mkdirSync(d, { recursive: true }), d)

/** Per tier: texture edge, share of triangles kept. Tuned to the budgets: model <= 1.5 MB, low <= 400 KB. */
const TIERS = { '': { tex: 2048, ratio: 0.3 }, '-low': { tex: 1024, ratio: 0.06 } }
const MASK = 1024
const UV_WEIGHT = 60

/**
 * The generator bakes the lenses into the frame as light, desaturated texels of the base-colour atlas.
 * Returns the lens mask (255 = lens) as 8-bit pixels. Small light patches (hinge rivets, specular
 * slivers) are kept as frame; edges are softened so 0.5 is a clean cut-off for alphaTest.
 */
export async function lensMask(baseColor, size = MASK) {
  const { data } = await sharp(baseColor).resize(size, size).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const raw = new Uint8Array(size * size)
  for (let i = 0; i < raw.length; i++) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2]
    const mx = Math.max(r, g, b)
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    raw[i] = lum > 0.6 && (mx - Math.min(r, g, b)) / (mx || 1) < 0.14 ? 255 : 0
  }
  const smooth = async (px, sigma, cut = 128) =>
    new Uint8Array(await sharp(Buffer.from(px), { raw: { width: size, height: size, channels: 1 } }).blur(sigma).threshold(cut).extractChannel(0).raw().toBuffer())
  // Components of `on` texels smaller than `min` are flipped by dropping them (on=1) or filling them (on=0).
  const filter = (px, on, min) => {
    const seen = new Uint8Array(px.length), stack = new Int32Array(px.length)
    const out = Uint8Array.from(px)
    for (let i = 0; i < px.length; i++) {
      if (seen[i] || (px[i] > 0) !== on) continue
      let sp = 0, n = 0
      const members = []
      stack[sp++] = i
      seen[i] = 1
      while (sp) {
        const p = stack[--sp], x = p % size
        members.push(p)
        n++
        for (const q of [x > 0 ? p - 1 : -1, x < size - 1 ? p + 1 : -1, p >= size ? p - size : -1, p < px.length - size ? p + size : -1])
          if (q >= 0 && !seen[q] && (px[q] > 0) === on) (seen[q] = 1), (stack[sp++] = q)
      }
      if (n < min) for (const p of members) out[p] = on ? 0 : 255
    }
    return out
  }
  let m = await smooth(raw, 3) // cuts thin tails and bleed off the lens blobs
  m = filter(m, true, 3000)
  m = filter(m, false, 800)
  m = await smooth(m, 4, 70) // grow ~3px so the pale halo around each lens rim goes to the glass, not the frame
  return sharp(Buffer.from(m), { raw: { width: size, height: size, channels: 1 } }).blur(1.2).extractChannel(0).raw().toBuffer()
}

const webp = (px, size = MASK) => sharp(Buffer.from(px), { raw: { width: size, height: size, channels: 1 } }).webp({ quality: 90 }).toBuffer()

/**
 * Simplify with UVs as weighted attributes: the lens mask is looked up by UV, so the cut between
 * glass and frame stays cleaner than with a position-only simplifier (macro shots, weight 60 vs 8).
 * Needs a welded, indexed, float mesh.
 */
const simplifyKeepingUVs = (ratio, uvWeight = UV_WEIGHT) => (doc) => {
  for (const prim of doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) {
    const index = prim.getIndices(), pos = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_0')
    const target = Math.floor((index.getCount() * ratio) / 3) * 3
    const [out] = MeshoptSimplifier.simplifyWithAttributes(
      new Uint32Array(index.getArray()), new Float32Array(pos.getArray()), 3, new Float32Array(uv.getArray()), 2, [uvWeight, uvWeight], null, target, 0.05, ['Permissive'],
    )
    index.setArray(out)
  }
}

export async function optimizeModel(rawGlb, id, outDir = join(OUT, 'models')) {
  mkdir(outDir)
  await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
  for (const [suffix, { tex, ratio }] of Object.entries(TIERS)) {
    const doc = await io.read(rawGlb)
    if (!suffix) {
      const base = doc.getRoot().listMaterials()[0].getBaseColorTexture().getImage()
      const lens = await lensMask(base)
      writeFileSync(join(outDir, `${id}-lens.webp`), await webp(lens))
      writeFileSync(join(outDir, `${id}-frame.webp`), await webp(lens.map((v) => 255 - v)))
    }
    await doc.transform(
      dedup(),
      weld(),
      simplifyKeepingUVs(ratio),
      textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [tex, tex], quality: 80 }),
      prune(),
      reorder({ encoder: MeshoptEncoder }),
      meshopt({ encoder: MeshoptEncoder, level: 'high' }),
    )
    const file = join(outDir, `${id}${suffix}.glb`)
    await io.write(file, doc)
  }
  return outDir
}

export const PORTRAIT_WIDTHS = [480, 960, 1600]

/** One source image -> `<name>-<w>.avif|webp` for each width. Never upscales. */
export async function optimizePortrait(src, name, outDir = join(OUT, 'img')) {
  mkdir(outDir)
  const files = []
  for (const w of PORTRAIT_WIDTHS) {
    for (const fmt of ['avif', 'webp']) {
      const file = join(outDir, `${name}-${w}.${fmt}`)
      await sharp(src).resize({ width: w, withoutEnlargement: true })[fmt]({ quality: fmt === 'avif' ? 55 : 78 }).toFile(file)
      files.push(file)
    }
  }
  return files
}

const ffmpeg = (...args) => {
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', ...args], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr}`)
}

/** Silent, looping ambient clip -> H.264 MP4 + VP9 WebM (720p, faststart) + poster. */
export function optimizeVideo(src, name = 'ambient', outDir = join(OUT, 'video')) {
  mkdir(outDir)
  const scale = ['-vf', 'scale=-2:720', '-an']
  ffmpeg('-i', src, ...scale, '-c:v', 'libx264', '-crf', '26', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(outDir, `${name}.mp4`))
  ffmpeg('-i', src, ...scale, '-c:v', 'libvpx-vp9', '-crf', '36', '-b:v', '0', '-row-mt', '1', join(outDir, `${name}.webm`))
  ffmpeg('-i', src, '-vf', 'scale=-2:720', '-frames:v', '1', join(outDir, `${name}-poster.webp`))
  return ['mp4', 'webm'].map((e) => join(outDir, `${name}.${e}`)).concat(join(outDir, `${name}-poster.webp`))
}

const list = (dir, ext) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(ext)) : [])

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const what = process.argv[2] ?? 'all'
  const all = what === 'all'
  if (all || what === 'models')
    for (const f of list(join(SRC, 'models'), '.raw.glb')) await optimizeModel(join(SRC, 'models', f), basename(f, '.raw.glb'))
  if (all || what === 'portraits')
    for (const f of list(join(SRC, 'portraits'), '.png')) await optimizePortrait(join(SRC, 'portraits', f), basename(f, '.png'))
  if (all || what === 'video') for (const f of list(join(SRC, 'video'), '.mp4')) optimizeVideo(join(SRC, 'video', f), basename(f, '.mp4'))
}
