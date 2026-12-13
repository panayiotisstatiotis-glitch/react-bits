import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FRAMES, SHOP_BRANDS, frameBySlug } from '../src/content/frames.ts'

test('every frame on the shop list, each with its own web address', () => {
  assert.equal(FRAMES.length, 60)
  assert.equal(new Set(FRAMES.map((f) => f.slug)).size, 60)
  for (const f of FRAMES) assert.match(f.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/)
  assert.ok(frameBySlug('ray-ban-rb2140-901'))
})

test('brands with the most frames first, and the frames in that order', () => {
  assert.deepEqual(SHOP_BRANDS, [['Ray-Ban', 28], ['Gucci', 9], ['Miu Miu', 9], ['Versace', 8], ['Jimmy Choo', 5], ['Brikston', 1]])
  assert.equal(FRAMES[0].brand, 'Ray-Ban')
  assert.equal(FRAMES.at(-1)?.brand, 'Brikston')
})

test('prices are rounded down to whole euros; sale frames keep the original price', () => {
  assert.deepEqual([frameBySlug('versace-ve2287-1002-87')?.price, frameBySlug('versace-ve2287-1002-87')?.was], [244, 349])
  assert.equal(frameBySlug('ray-ban-rb4940-6834-87')?.price, 157)
  assert.equal(FRAMES.filter((f) => f.was).length, 9)
  assert.ok(FRAMES.every((f) => Number.isInteger(f.price) && (f.was === null || f.was > f.price)))
})
