import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, statSync } from 'node:fs'
import { ASSETS, AMBIENT_VIDEO } from '../src/content/assets.ts'
import { FRAMES } from '../src/content/frames.ts'
// @ts-expect-error plain .mjs config, no types
import { FRAMES as CONFIG } from '../scripts/frames.config.mjs'

const pub = (p: string) => new URL(`../public${p}`, import.meta.url)
const size = (p: string) => statSync(pub(p)).size

// Models are complete. Portraits and the ambient video arrive in part B-2 and stay optional until then.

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

test('every referenced file exists under public/', () => {
  for (const a of Object.values(ASSETS)) for (const p of [a.portrait?.avif, a.portrait?.webp]) if (p) assert.ok(existsSync(pub(p)), p)
  for (const p of Object.values(AMBIENT_VIDEO ?? {})) assert.ok(existsSync(pub(p)), p)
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

test('every portrait has English and Greek alt text', () => {
  for (const [id, a] of Object.entries(ASSETS)) {
    if (!a.portrait) continue
    assert.ok(a.portrait.alt.en && a.portrait.alt.el, id)
  }
})
