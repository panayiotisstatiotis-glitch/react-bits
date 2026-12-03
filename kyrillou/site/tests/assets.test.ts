import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ASSETS, AMBIENT_VIDEO } from '../src/content/assets.ts'
import { FRAMES } from '../src/content/frames.ts'
// @ts-expect-error plain .mjs config, no types
import { FRAMES as CONFIG } from '../scripts/frames.config.mjs'

const pub = (p: string) => new URL(`../public${p}`, import.meta.url)
const size = (p: string) => statSync(pub(p)).size

// Everything exists: models, portraits and the ambient video.

test('every frame has an ASSETS entry and a processing config', () => {
  for (const f of FRAMES) {
    assert.ok(ASSETS[f.id], f.id)
    assert.ok(CONFIG[f.id], `scripts/frames.config.mjs ${f.id}`)
  }
})

test('every frame has a model and a low model under public/', () => {
  for (const f of FRAMES) {
    const a = ASSETS[f.id]
    for (const p of [a.model, a.modelLow]) assert.ok(existsSync(pub(p)), `${f.id}: ${p}`)
  }
})

test('every frame has portrait files at 480, 960 and 1600w on disk', () => {
  for (const f of FRAMES) {
    const p = ASSETS[f.id].portrait
    for (const base of [p.avif, p.webp]) for (const w of [480, 960, 1600]) assert.ok(existsSync(pub(base.replace('-960.', `-${w}.`))), `${f.id}: ${base} @${w}`)
  }
})

test('the ambient video, its WebM and poster exist and the loop is H.264 of about 7 s', () => {
  for (const p of Object.values(AMBIENT_VIDEO)) assert.ok(existsSync(pub(p)), p)
  const probe = (f: string, entries: string) => spawnSync('ffprobe', ['-v', 'error', '-show_entries', entries, '-of', 'csv=p=0', fileURLToPath(pub(f))], { encoding: 'utf8' }).stdout.trim()
  assert.match(probe(AMBIENT_VIDEO.mp4, 'stream=codec_name,codec_type'), /^h264,video$/, 'H.264 video only (silent)')
  assert.match(probe(AMBIENT_VIDEO.webm, 'stream=codec_name'), /^vp9$/)
  for (const f of [AMBIENT_VIDEO.mp4, AMBIENT_VIDEO.webm]) {
    const d = Number(probe(f, 'format=duration'))
    assert.ok(d >= 7 && d <= 8.5, `${f} duration ${d}`)
  }
})

test('models are within the size caps (1.5 MB, low 400 KB)', () => {
  for (const [id, a] of Object.entries(ASSETS)) {
    assert.ok(size(a.model) <= 1_500_000, `${id} model ${size(a.model)}`)
    assert.ok(size(a.modelLow) <= 400_000, `${id} modelLow ${size(a.modelLow)}`)
  }
})

test('the runtime lens kind matches the processing config', () => {
  for (const f of FRAMES) assert.equal(ASSETS[f.id].lens, CONFIG[f.id].lens.mode, f.id)
})

test('every portrait has English and Greek alt text that marks the frame as a placeholder', () => {
  for (const [id, a] of Object.entries(ASSETS)) {
    assert.ok(a.portrait.alt.en.trim() && a.portrait.alt.el.trim(), id)
    assert.match(a.portrait.alt.en, /placeholder design/, id)
    assert.match(a.portrait.alt.el, /δοκιμαστικός σχεδιασμός/, id)
  }
})

test('portraits and the video stay small (1600w WebP <= 250 KB, AVIF smaller; MP4/WebM <= 1.5 MB)', () => {
  for (const f of FRAMES) {
    const p = ASSETS[f.id].portrait
    const webp = size(p.webp.replace('-960.', '-1600.')), avif = size(p.avif.replace('-960.', '-1600.'))
    assert.ok(webp <= 250_000 && avif < webp, `${f.id}: webp ${webp} avif ${avif}`)
  }
  assert.ok(size(AMBIENT_VIDEO.mp4) <= 1_500_000 && size(AMBIENT_VIDEO.webm) <= 1_500_000)
})

test('every collection has frames, and every frame has material and colourways (the journey assumes it)', () => {
  for (const c of ['optical', 'sun', 'kids']) assert.equal(FRAMES.filter((f) => f.collection === c).length, 2, c)
  for (const f of FRAMES) assert.ok(f.material.en && f.material.el && f.colorways.length > 0, f.id)
})
