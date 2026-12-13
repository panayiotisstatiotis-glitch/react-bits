// Exports the shop's product photos for the frame pages and the shop cards.
// usage: node scripts/frame-photos.mjs [photos folder] [output folder] [list file]
//   defaults: photos-src/frames → public/photos/frames/<frame>/, list in src/content/frame-photos.json
// Name each photo after its frame and angle, as the shop was asked: RB2140-901-front.jpg, VE2287-1002-87-angle2.jpg.
// Photos are only resized (AVIF + WebP at each width up to their own): no retouching, no upscaling. Phone location data is dropped.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { VIEWS, byView, photoTarget } from '../src/content/frames.ts'

const [src = 'photos-src/frames', out = 'public/photos/frames', list = 'src/content/frame-photos.json'] = process.argv.slice(2)
const WIDTHS = [160, 480, 960, 1440] // thumbnails, cards, the frame page on phones, the frame page on computers

const files = readdirSync(src).filter((f) => !f.startsWith('.'))
const unknown = files.filter((f) => !photoTarget(f))
if (unknown.length) throw new Error(`Rename these as model-colour-angle (RB2140-901-front.jpg; angles: ${VIEWS.join(', ')}; JPEG, PNG, WebP, AVIF or TIFF):\n  ${unknown.join('\n  ')}`)
const twice = files.map((f) => `${photoTarget(f).slug}/${photoTarget(f).name}`).filter((k, i, all) => all.indexOf(k) !== i)
if (twice.length) throw new Error(`Two photos for the same frame and angle: ${twice.join(', ')}`)

// shortcut: re-exports every photo on each run (minutes for a few hundred); export only new files if that gets slow
rmSync(out, { recursive: true, force: true })
const photos = {}
for (const file of files) {
  const { slug, name, view } = photoTarget(file)
  const img = sharp(path.join(src, file)).rotate().flatten({ background: '#ffffff' }) // upright, and transparent backgrounds white
  const { data, info } = await img.clone().raw().toBuffer({ resolveWithObject: true })
  // The background: the average of the top-left corner, to fill the frame page's 3:2 space around photos of another shape.
  const rgb = [0, 1, 2].map((c) => {
    let sum = 0
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) sum += data[(y * info.width + x) * info.channels + c]
    return Math.round(sum / 64)
  })
  const widths = [...new Set(WIDTHS.map((w) => Math.min(w, info.width)))]
  mkdirSync(path.join(out, slug), { recursive: true })
  for (const w of widths) {
    const r = img.clone().resize({ width: w })
    await r.clone().avif({ quality: 62, effort: 6 }).toFile(path.join(out, slug, `${name}-${w}.avif`))
    await r.clone().webp({ quality: 82, effort: 6 }).toFile(path.join(out, slug, `${name}-${w}.webp`))
  }
  const w = widths.at(-1)
  ;(photos[slug] ??= []).push({ name, view, w, h: Math.round((info.height * w) / info.width), bg: `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`, widths })
}
const sorted = Object.fromEntries(Object.keys(photos).sort().map((slug) => [slug, photos[slug].sort(byView)]))
writeFileSync(list, JSON.stringify(sorted, null, 1) + '\n')
console.log(`${files.length} photos of ${Object.keys(sorted).length} frames → ${out}`)
