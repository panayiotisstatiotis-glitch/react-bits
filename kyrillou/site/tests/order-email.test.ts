import { test } from 'node:test'
import assert from 'node:assert/strict'
import { orderEmail } from '../src/server/order-email.ts'

test('the delivery address in the order email names the country', () => {
  const session = { id: 'cs_test_1', livemode: false, amount_total: 24900, shipping_cost: { amount_total: 500 },
    customer_details: { name: 'Jo', email: 'jo@example.com', phone: '+35799123456' },
    collected_information: { shipping_details: { name: 'Jo', address: { line1: 'Odos 1', line2: null, postal_code: '8046', city: 'Πάφος', country: 'CY' } } } }
  const { text } = orderEmail(session as never, { lines: [], oversold: [] })
  assert.match(text, /8046 Πάφος\nCyprus\n/)
  assert.doesNotMatch(text, /\nCY\n/)
})
