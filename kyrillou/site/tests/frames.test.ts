import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FRAMES, SHOP_BRANDS, byView, frameBySlug, photoTarget } from '../src/content/frames.ts'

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

test('a photo file finds its frame and angle from the name the shop gives it', () => {
  assert.deepEqual(photoTarget('RB2140-901-front.jpg'), { slug: 'ray-ban-rb2140-901', name: 'front', view: 'front' })
  assert.deepEqual(photoTarget('VE2287-1002-87-angle2.JPG'), { slug: 'versace-ve2287-1002-87', name: 'angle2', view: 'angle' })
  assert.deepEqual(photoTarget('MU 11Z 1BK5S0 side.png'), { slug: 'miu-miu-mu-11z-1bk5s0', name: 'side', view: 'side' })
  assert.equal(photoTarget('RB2140-901-banana.jpg'), undefined, 'unknown angle')
  assert.equal(photoTarget('XX123-1-front.jpg'), undefined, 'unknown frame')
  assert.equal(photoTarget('RB2140-901-front.heic'), undefined, 'a format the export cannot read')
  // every frame can be named, and no two frames share a name
  for (const f of FRAMES) assert.equal(photoTarget(`${f.model}-${f.code.replaceAll('/', '-')}-front.jpg`)?.slug, f.slug)
})

test('photos show front first, then the angles, side, back and folded', () => {
  const names = ['side', 'folded', 'angle2', 'front', 'back', 'angle'].map((name) => photoTarget(`RB2140-901-${name}.jpg`)!)
  assert.deepEqual(names.sort(byView).map((p) => p.name), ['front', 'angle', 'angle2', 'side', 'back', 'folded'])
})

test('until the shop sends photos, no frame has any', () => {
  assert.ok(FRAMES.every((f) => Array.isArray(f.photos) && f.photos.length === 0))
})
