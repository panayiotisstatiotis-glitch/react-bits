import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseBasket } from '../src/b/shop/basket.ts'

test('the basket kept on the device reads back as frame → how many', () => {
  assert.deepEqual(parseBasket('{"ray-ban-rb2140-901":2,"gucci-gg1278s-001":1}'), { 'ray-ban-rb2140-901': 2, 'gucci-gg1278s-001': 1 })
  assert.deepEqual(parseBasket(null), {}, 'nothing stored yet')
})

test('anything else stored there is ignored, never trusted', () => {
  for (const junk of ['not json', '[1,2]', 'null', '7', '"text"']) assert.deepEqual(parseBasket(junk), {}, junk)
  assert.deepEqual(
    parseBasket('{"a-frame":0,"b-frame":-1,"c-frame":1.5,"d-frame":"2","Bad Slug":1,"__proto__":1,"e-frame":3}'),
    { 'e-frame': 3 },
    'only whole numbers above zero, for names a frame could have',
  )
})
