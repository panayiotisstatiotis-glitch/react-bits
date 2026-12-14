// A build of the site with sample photos, for the gallery and admin tests (tests/e2e/): out-fixture/, never published.
// Its admin panel talks to the test stand-in for Supabase (tests/e2e/fake-supabase.mjs) on 127.0.0.1:54321.
// The samples are drawings marked "Sample photo", made here and put through the real export, so no real photo is needed.
// The real build in out/ is set aside meanwhile and put back.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'

// node scripts/build-fixture.mjs [frames.json out-dir]: the same build on another frame list (tests/break-ui/run.mjs).
const [data, outDir = 'out-fixture'] = process.argv.slice(2)
const listEnv = data ? { FRAMES_DATA: path.resolve(data) } : {}
const tmp = mkdtempSync(path.join(tmpdir(), 'kyrillou-fixture-'))
const src = path.join(tmp, 'src')
mkdirSync(src)
// Six angles for one frame (one on a grey card, one taller, one small), and a single photo for another.
const SAMPLES = [
  ['VE2287-1002-87-front', 1500, 1000, '#ffffff'], ['VE2287-1002-87-angle', 1500, 1000, '#ffffff'], ['VE2287-1002-87-angle2', 1500, 1000, '#e9e6e1'],
  ['VE2287-1002-87-side', 1500, 1000, '#ffffff'], ['VE2287-1002-87-back', 900, 600, '#ffffff'], ['VE2287-1002-87-folded', 1200, 1000, '#ffffff'],
  ['RB2140-901-front', 1500, 1000, '#ffffff'],
]
const drawing = (label, w, h, bg) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 1500 1000" preserveAspectRatio="xMidYMid meet">
  <rect x="-1000" y="-1000" width="3500" height="3000" fill="${bg}"/>
  <g fill="#2c2c2c" fill-opacity="0.82" stroke="#141414" stroke-width="16" stroke-linejoin="round">
    <path d="M330 420 h360 q20 0 18 30 l-22 140 q-12 60 -90 60 h-160 q-80 0 -110 -70 l-24 -130 q-4 -30 28 -30z"/>
    <path d="M1170 420 h-360 q-20 0 -18 30 l22 140 q12 60 90 60 h160 q80 0 110 -70 l24 -130 q4 -30 -28 -30z"/>
  </g>
  <path d="M708 452 q42 -34 84 0 M300 436 l-90 -16 M1200 436 l90 -16" fill="none" stroke="#141414" stroke-width="16" stroke-linecap="round"/>
  <text x="750" y="860" text-anchor="middle" font-family="sans-serif" font-size="46" fill="#8b8b8b">Sample photo · ${label}</text>
</svg>`
await Promise.all(SAMPLES.map(([name, w, h, bg]) =>
  sharp(Buffer.from(drawing(name.split('-').at(-1), w, h, bg))).jpeg({ quality: 92 }).toFile(path.join(src, `${name}.jpg`))))
execFileSync('node', ['scripts/frame-photos.mjs', src, path.join(tmp, 'frames'), path.join(tmp, 'frame-photos.json')], { stdio: 'inherit', env: { ...process.env, ...listEnv } })

const real = existsSync('out') ? 'out.real' : null
if (real) { rmSync(real, { recursive: true, force: true }); renameSync('out', real) }
try {
  execFileSync(path.join('node_modules', '.bin', 'next'), ['build'], { stdio: 'inherit', env: { ...process.env, ...listEnv, FRAME_PHOTOS: path.join(tmp, 'frame-photos.json'), NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test-only' } })
  rmSync(outDir, { recursive: true, force: true })
  renameSync('out', outDir)
  cpSync(path.join(tmp, 'frames'), path.join(outDir, 'photos', 'frames'), { recursive: true })
} finally {
  if (real) renameSync(real, 'out')
  rmSync(tmp, { recursive: true, force: true })
}
console.log(`sample build → ${outDir}/`)
