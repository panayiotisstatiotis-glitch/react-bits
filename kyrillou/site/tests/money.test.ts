import { test } from 'node:test'
import assert from 'node:assert/strict'
import { discount, euro } from '../src/b/shop/money.ts'

test('prices show cents only when they have them, the way each language writes euros', () => {
  assert.equal(euro('en', 244), '€244')
  assert.equal(euro('en', 2890.3), '€2,890.30')
  assert.equal(euro('el', 2890.3).replace(/\s/g, ' '), '2.890,30 €')
  assert.equal(euro('en', 0.1 + 0.2 + 244), '€244.30', 'a sum of prices is shown to the cent')
})

test('a sale badge only for a real discount: 5% or more', () => {
  assert.equal(discount(244, 349), 30)
  assert.equal(discount(95, 100), 5)
  assert.equal(discount(149, 150), null, '−1% is not worth a badge')
  assert.equal(discount(399, 400), null, 'and never "−0%"')
  assert.equal(discount(244, null), null, 'not on sale')
})
