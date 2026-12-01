import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, statSync } from 'node:fs'
import { ASSETS, AMBIENT_VIDEO } from '../src/content/assets.ts'
import { FRAMES } from '../src/content/frames.ts'

const pub = (p: string) => new URL(`../public${p}`, import.meta.url)
const size = (p: string) => statSync(pub(p)).size

// Part A: only `panto` has generated files; the rest use the code-built Glasses (model: null).
// Part B tightens this once every frame, portrait and the video exist.

test('every frame has an ASSETS entry', () => {
  for (const f of FRAMES) assert.ok(ASSETS[f.id], f.id)
})

test('every referenced file exists under public/', () => {
  const files = Object.values(ASSETS).flatMap((a) => [a.model, a.modelLow, a.lensMask, a.frameMask, a.portrait?.avif, a.portrait?.webp])
  assert.ok(files.some(Boolean))
  for (const p of files) if (p) assert.ok(existsSync(pub(p)), p)
  for (const p of Object.values(AMBIENT_VIDEO ?? {})) assert.ok(existsSync(pub(p)), p)
})

test('models are within the size caps', () => {
  for (const [id, a] of Object.entries(ASSETS)) {
    if (a.model) assert.ok(size(a.model) <= 1.5 * 1024 * 1024, `${id} model ${size(a.model)}`)
    if (a.modelLow) assert.ok(size(a.modelLow) <= 400 * 1024, `${id} modelLow ${size(a.modelLow)}`)
  }
})

test('a generated model comes with its low tier and both masks', () => {
  for (const [id, a] of Object.entries(ASSETS)) {
    const set = [a.model, a.modelLow, a.lensMask, a.frameMask]
    assert.ok(set.every(Boolean) || set.every((v) => v === null), id)
  }
  assert.ok(ASSETS.panto.model)
})

test('every portrait has English and Greek alt text', () => {
  for (const [id, a] of Object.entries(ASSETS)) {
    if (!a.portrait) continue
    assert.ok(a.portrait.alt.en && a.portrait.alt.el, id)
  }
})
