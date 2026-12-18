import { test } from 'node:test'
import assert from 'node:assert/strict'
import { customerEmail, orderEmail, orderRef, sendCustomerEmail } from '../src/server/order-email.ts'
import { LEGAL } from '../src/content/legal/index.ts'
import { getDict } from '../src/i18n/index.ts'
import { euro } from '../src/b/shop/money.ts'

const CHECKOUT = '1a2b3c4d-0000-4000-8000-000000000abc'
const greek = {
  id: 'cs_test_1', livemode: false, locale: 'el', client_reference_id: CHECKOUT, amount_total: 37500, shipping_cost: { amount_total: 500 },
  customer_details: { name: 'Μαρία Γεωργίου', email: 'maria@example.com', phone: '+35799123456' },
  collected_information: { shipping_details: { name: 'Μαρία Γεωργίου', address: { line1: 'Οδός Ελευθερίας 1', line2: null, postal_code: '8046', city: 'Πάφος', country: 'CY' } } },
}
const order = { lines: [{ brand: 'Gucci', model: 'GG1331S', model_name: null, color_code: '001', quantity: 1, price_eur: 370 }], oversold: [] }

test('the delivery address in the order email names the country', () => {
  const session = { id: 'cs_test_1', livemode: false, amount_total: 24900, shipping_cost: { amount_total: 500 },
    customer_details: { name: 'Jo', email: 'jo@example.com', phone: '+35799123456' },
    collected_information: { shipping_details: { name: 'Jo', address: { line1: 'Odos 1', line2: null, postal_code: '8046', city: 'Πάφος', country: 'CY' } } } }
  const { text } = orderEmail(session as never, { lines: [], oversold: [] })
  assert.match(text, /8046 Πάφος\nCyprus\n/)
  assert.doesNotMatch(text, /\nCY\n/)
})

test('the order reference is KE- and the first 8 characters of the checkout id', () => {
  assert.equal(orderRef(CHECKOUT), 'KE-1A2B3C4D')
  assert.equal(orderRef('not a checkout'), null)
})

test("the shop's order email carries the order reference", () => {
  const { subject, text } = orderEmail(greek as never, order, 'sent')
  assert.match(subject, /New order KE-1A2B3C4D: 1 frame/)
  assert.match(text, /^Order: KE-1A2B3C4D$/m)
})

test('the shop is told when the customer got no confirmation email, so a printed copy goes with the frames', () => {
  for (const status of ['skipped', 'refused'] as const) assert.match(orderEmail(greek as never, order, status).text, /printed copy/, status)
  assert.match(orderEmail(greek as never, order, 'skipped').text, /gave no email address/)
  assert.doesNotMatch(orderEmail(greek as never, order, 'sent').text, /printed copy/)
})

test("the customer's confirmation is in their language: the order, delivery, total, address, cancelling online, the returns terms, the model form and the shop's details", () => {
  const t = getDict('el')
  const { subject, text } = customerEmail(greek as never, order)
  assert.match(subject, /KE-1A2B3C4D/)
  assert.ok(subject.includes('παραγγελία'), subject)
  for (const part of [
    `1 × Gucci GG1331S 001: ${euro('el', 370)}`, `${t.checkout.delivery}: ${euro('el', 5)}`, `${t.checkout.totalPaid}: ${euro('el', 375)}`,
    'Οδός Ελευθερίας 1', '8046 Πάφος', 'https://kyrilloueyecare.com/b/el/withdraw/?order=KE-1A2B3C4D', LEGAL.el.returns.title,
    'Προς: Kyrillou Eyecare', 'CY10103800Q', '927600/6/4778', 'kirilloueyecare@gmail.com', '+357 26 935333',
    'https://kyrilloueyecare.com/b/el/terms/', 'https://kyrilloueyecare.com/b/el/privacy/', LEGAL.el.email.test,
  ]) assert.ok(text.replace(/\u00a0/g, ' ').includes(part.replace(/\u00a0/g, ' ')), part)
  assert.doesNotMatch(text, /undefined|null|NaN|\{\w+\}/)
})

test('a pick-up order says where to collect it; an unknown language gets English; a live payment has no test note', () => {
  const s = { ...greek, livemode: true, locale: 'auto', shipping_cost: null, amount_total: 37000, collected_information: { shipping_details: null } }
  const { text } = customerEmail(s as never, order)
  assert.ok(text.includes(LEGAL.en.email.pickup.replace('{address}', LEGAL.en.ui.address)), text.slice(0, 300))
  assert.ok(text.includes('https://kyrilloueyecare.com/b/en/withdraw/?order=KE-1A2B3C4D'))
  assert.ok(!text.includes(LEGAL.en.email.shipTo) && !text.includes(LEGAL.en.email.test))
})

test('a frame that sold out before the payment arrived is flagged to the customer', () => {
  const { text } = customerEmail(greek as never, { ...order, oversold: [{ brand: 'Gucci', model: 'GG1331S', color_code: '001' }] })
  assert.ok(text.includes(LEGAL.el.email.soldOut))
})

test("the customer email comes from the shop's own address, gives up on a refused address, and asks Stripe to try again when Resend is down", async () => {
  const realFetch = globalThis.fetch
  const env = { ...process.env }
  const sent: { to: string[]; reply_to?: string; from: string }[] = []
  let status = 200
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)))
    return new Response('{}', { status })
  }) as typeof fetch
  try {
    process.env.RESEND_API_KEY = 're_test'
    // A leftover ORDER_EMAIL_FROM setting in Vercel, broken or empty, once stopped every email: no setting picks the sender.
    for (const setting of [undefined, '', 'Kyrillou Eyecare <orders@kyrilloueyecare.com>Config']) {
      if (setting === undefined) delete process.env.ORDER_EMAIL_FROM
      else process.env.ORDER_EMAIL_FROM = setting
      assert.equal(await sendCustomerEmail(greek as never, order), 'sent')
      assert.deepEqual([sent.at(-1)?.to, sent.at(-1)?.reply_to, sent.at(-1)?.from], [['maria@example.com'], 'kirilloueyecare@gmail.com', 'Kyrillou Eyecare <orders@kyrilloueyecare.com>'], JSON.stringify(setting))
    }
    status = 422
    assert.equal(await sendCustomerEmail(greek as never, order), 'refused')
    for (status of [500, 429]) await assert.rejects(sendCustomerEmail(greek as never, order), /Resend answered/, String(status))
    status = 200
    assert.equal(await sendCustomerEmail({ ...greek, customer_details: { ...greek.customer_details, email: null } } as never, order), 'skipped')
    assert.equal(await sendCustomerEmail(greek as never, { lines: [], oversold: [] }), 'skipped')
  } finally {
    globalThis.fetch = realFetch
    process.env = env
  }
})

test("the shop's email for a payment that matches no order has no empty frames heading", () => {
  const { text } = orderEmail(greek as never, { lines: [], oversold: [] })
  assert.doesNotMatch(text, /^Frames:$/m)
  assert.match(orderEmail(greek as never, order, 'sent').text, /^Frames:\n1 × Gucci GG1331S, colour 001: /m)
})
