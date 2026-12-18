import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import Stripe from 'stripe'
import { startDb } from '../db/pg.mjs'
import { startFakeSupabase } from './fake-supabase.mjs'
import { startFakeResend, startFakeStripe } from './fake-stripe.mjs'
import { startSite } from '../serve.mjs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

// Phase 3 checkout on the test build (npm run build:fixture → .next-fixture/), run as Vercel runs it: the API routes
// talk to the stand-ins for Supabase (on a test Postgres with the real migrations), Stripe and Resend.
const PORT = 4796
const KEYS = {
  SUPABASE_SECRET_KEY: 'sb_secret_test-only', STRIPE_SECRET_KEY: 'sk_test_fixture', STRIPE_WEBHOOK_SECRET: 'whsec_fixture',
  STRIPE_API_BASE: 'http://127.0.0.1:12111', RESEND_API_KEY: 're_test_fixture', RESEND_API_URL: 'http://127.0.0.1:12112', ORDER_EMAIL_TO: 'orders@example.com',
}
let db, apiDb, api, stripe, resend, site, browser
const signer = new Stripe('sk_test_signer')
const one = async (sql, params) => (await db.admin.query(sql, params)).rows[0]
const stock = async (model, code) => (await one('select stock from public.frames where model = $1 and color_code = $2', [model, code])).stock
const setStock = (model, code, n) => db.admin.query('update public.frames set stock = $3 where model = $1 and color_code = $2', [model, code, n])
const statuses = async (checkout) => (await db.admin.query('select status from public.sales where checkout_id = $1', [checkout])).rows.map((r) => r.status)
const item = (brand, model, color_code, quantity = 1) => ({ brand, model, color_code, quantity })
const json = async (r) => ({ status: r.status, body: await r.json().catch(() => null) })
const post = (path, body) => fetch(`${site.url}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(json)
const open = (items, { delivery = 'ship', locale = 'en', replaces } = {}) => post('/api/checkout/', { locale, delivery, items, replaces })
const release = (session) => post('/api/checkout/release/', { session })
const lastSession = () => [...stripe.sessions.values()].at(-1)
const toShop = () => resend.emails.filter((e) => e.to[0] === KEYS.ORDER_EMAIL_TO)
const toCustomer = () => resend.emails.filter((e) => e.to[0] !== KEYS.ORDER_EMAIL_TO)
const refOf = (s) => `KE-${s.client_reference_id.slice(0, 8).toUpperCase()}`
let events = 0
function deliver(type, session, { id = `evt_test_${++events}`, secret = KEYS.STRIPE_WEBHOOK_SECRET } = {}) {
  const payload = JSON.stringify({ id, object: 'event', type, livemode: false, created: Math.floor(Date.now() / 1000), data: { object: session } })
  const signature = signer.webhooks.generateTestHeaderString({ payload, secret })
  return fetch(`${site.url}/api/stripe-webhook/`, { method: 'POST', headers: { 'stripe-signature': signature, 'content-type': 'application/json' }, body: payload }).then(json)
}
const MARIA = { name: 'Maria Georgiou', email: 'maria@example.com', phone: '+35799123456' }
// The session as Stripe sends it once the customer has paid: the frames' total plus delivery, when there is one.
const paid = (s, extra = {}) => ({
  ...s, status: 'complete', payment_status: 'paid', currency: 'eur', customer_details: { ...MARIA, address: null },
  amount_total: s.line_items.reduce((t, l) => t + +l.price_data.unit_amount * +l.quantity, 0) + (s.shipping_options ? 500 : 0),
  collected_information: { shipping_details: { name: MARIA.name, address: { line1: '12 Ledras Street', line2: null, city: 'Nicosia', postal_code: '1011', country: 'CY', state: null } } },
  shipping_cost: { amount_total: 500 }, ...extra,
})

before(async () => {
  db = await startDb(54333)
  apiDb = await db.connect()
  api = await startFakeSupabase(54321, apiDb, {}, { secretKey: KEYS.SUPABASE_SECRET_KEY })
  stripe = await startFakeStripe(12111, KEYS.STRIPE_SECRET_KEY)
  resend = await startFakeResend(12112, KEYS.RESEND_API_KEY)
  site = await startSite({ dist: '.next-fixture', port: PORT, env: KEYS })
  browser = await chromium.launch()
})
after(async () => {
  await browser?.close()
  await site?.stop()
  stripe?.close()
  resend?.close()
  api?.close()
  await apiDb?.end()
  await db?.stop()
})

test('opening checkout holds the basket and opens an embedded Stripe page at the database prices, card only, for 30 minutes', async () => {
  const r = await open([item('Ray-Ban', 'RB3025', '001/58'), item('Versace', 'VE2287', '1002/87')], { locale: 'el' })
  assert.equal(r.status, 200)
  const s = lastSession()
  assert.equal(r.body.clientSecret, s.client_secret)
  assert.equal(s.ui_mode, 'embedded_page')
  assert.equal(s.mode, 'payment')
  assert.equal(s.locale, 'el')
  assert.deepEqual(s.allowed_payment_method_types, ['card'])
  assert.deepEqual(s.line_items.map((l) => [l.price_data.product_data.name, l.price_data.unit_amount, l.price_data.currency, l.quantity]),
    [['Ray-Ban RB3025 Aviator Large Metal 001/58', '24900', 'eur', '1'], ['Versace VE2287 1002/87', '24400', 'eur', '1']])
  assert.equal(s.line_items[0].price_data.product_data.description, undefined, 'the colour code is in the name')
  const minutes = (+s.expires_at - Date.now() / 1000) / 60
  assert.ok(minutes > 30 && minutes < 32, `closes after ${minutes} minutes`)
  assert.match(s.return_url, /^http:\/\/[^/]+\/b\/el\/checkout\/done\/\?session_id=\{CHECKOUT_SESSION_ID\}$/) // this site's own address
  assert.equal(s.phone_number_collection.enabled, 'true')
  assert.deepEqual(s.shipping_address_collection.allowed_countries, ['CY'])
  assert.deepEqual([s.shipping_options[0].shipping_rate_data.type, s.shipping_options[0].shipping_rate_data.fixed_amount.amount], ['fixed_amount', '500'])
  assert.equal(s.metadata.checkout_id, s.client_reference_id)
  assert.deepEqual(await statuses(s.client_reference_id), ['pending', 'pending'])
  assert.equal(await stock('RB3025', '001/58'), 0)
})

test('Pick up in store asks for no address and charges no delivery', async () => {
  assert.equal((await open([item('Ray-Ban', 'RB2140', '901')], { delivery: 'pickup' })).status, 200)
  const s = lastSession()
  assert.equal(s.shipping_address_collection, undefined)
  assert.equal(s.shipping_options, undefined)
  assert.equal(s.name_collection.individual.enabled, 'true', 'a name for the order, without an address')
})

test('a basket with a frame that hasn\'t enough left is told which, and nothing is held or opened', async () => {
  const sessions = stripe.sessions.size
  await setStock('GG1278S', '001', 1)
  const r = await open([item('Gucci', 'GG1278S', '001', 2), item('Ray-Ban', 'RB3025', '001/58')])
  assert.equal(r.status, 409)
  assert.deepEqual(r.body.short.map((s) => [s.model, s.left]).sort(), [['GG1278S', 1], ['RB3025', 0]])
  assert.equal(stripe.sessions.size, sessions)
  assert.equal(await stock('GG1278S', '001'), 1)
})

test('when Stripe cannot open the page, the hold is let go at once', async () => {
  stripe.failNext = 10 // Stripe's library tries a failed request again by itself, so it has to keep failing
  const r = await open([item('Ray-Ban', 'RB3016', 'W0366')])
  stripe.failNext = 0
  assert.equal(r.status, 502)
  assert.equal(await stock('RB3016', 'W0366'), 1)
  assert.equal((await one("select count(*)::int as n from public.sales where status = 'pending' and frame_id = (select id from public.frames where model = 'RB3016')")).n, 0)
})

test('a bad request is refused and holds nothing', async () => {
  const sessions = stripe.sessions.size
  const pending = async () => (await one("select count(*)::int as n from public.sales where status = 'pending'")).n
  const before = await pending()
  for (const [items, opts] of [
    [[], {}], [[item('Ray-Ban', 'RB2238', '901/71', 0)]], [[item('Ray-Ban', 'RB2238', '901/71', 1.5)]],
    [[item('Ray-Ban', 'RB2238', '901/71')], { delivery: 'drone' }], [[item('Ray-Ban', 'RB2238', '901/71')], { locale: 'de' }],
    [[item('Ray-Ban', 'RB2238', '901/71')], { replaces: 'nonsense' }],
  ]) assert.equal((await open(items, opts)).status, 400, JSON.stringify([items, opts]))
  assert.equal((await fetch(`${site.url}/api/checkout/`, { method: 'POST', body: 'not json' })).status, 400)
  assert.equal(stripe.sessions.size, sessions)
  assert.equal(await pending(), before)
})

test('the webhook turns away a call that Stripe did not sign', async () => {
  await open([item('Ray-Ban', 'RB2238', '901/71')])
  const s = lastSession()
  assert.equal((await deliver('checkout.session.completed', paid(s), { secret: 'whsec_someone_else' })).status, 400)
  assert.deepEqual(await statuses(s.client_reference_id), ['pending'])
  assert.equal(resend.emails.length, 0)
})

test('paid: the sales become paid, the customer gets their confirmation and the owner gets one email with the customer, delivery and frames; the same event again changes nothing', async () => {
  await open([item('Ray-Ban', 'RB2180', '710/73'), item('Ray-Ban', 'RB2198', '901/56')], { locale: 'el' })
  const s = lastSession()
  const ref = refOf(s)
  const evt = { id: 'evt_paid_once' }
  assert.equal((await deliver('checkout.session.completed', paid(s), evt)).status, 200)
  assert.deepEqual(await statuses(s.client_reference_id), ['paid', 'paid'])
  assert.equal(resend.emails.length, 2)
  const e = toShop()[0]
  assert.match(e.subject, new RegExp(`^\\[TEST\\] New order ${ref}: 2 frames`))
  for (const part of [`Order: ${ref}`, 'Maria Georgiou', 'maria@example.com', '+35799123456', '12 Ledras Street', '1011 Nicosia', 'Ray-Ban RB2180', '710/73', 'Ray-Ban RB2198 Bill', '901/56', 'Delivery: €5', 'Total paid: €389'])
    assert.ok(e.text.includes(part), `the shop's email has ${part}`)
  assert.ok(!e.text.includes('printed copy'), 'the customer got their confirmation, so no paper copy is needed')
  assert.equal(e.idempotencyKey, `order-${s.id}`)
  const c = toCustomer()[0]
  assert.deepEqual(c.to, ['maria@example.com'])
  assert.equal(c.from, 'Kyrillou Eyecare <orders@kyrilloueyecare.com>', "the shop's own address, with no setting needed")
  assert.equal(c.reply_to, 'kirilloueyecare@gmail.com')
  assert.equal(c.idempotencyKey, `customer-${s.id}`)
  assert.match(c.subject, new RegExp(`${ref}`))
  for (const part of ['Ray-Ban RB2180', '710/73', '12 Ledras Street', 'Κύπρος', `/b/el/withdraw/?order=${ref}`, 'Υπόδειγμα εντύπου υπαναχώρησης', 'CY10103800Q'])
    assert.ok(c.text.includes(part), `the customer's email has ${part}`)
  assert.equal((await deliver('checkout.session.completed', paid(s), evt)).status, 200)
  assert.equal(resend.emails.length, 2)
  assert.deepEqual(await statuses(s.client_reference_id), ['paid', 'paid'])
})

test('a pickup order says so in the email', async () => {
  assert.equal((await open([item('Jimmy Choo', 'JC5068U', '5000/87')], { delivery: 'pickup' })).status, 200, 'its own checkout opened')
  const s = lastSession()
  const before = resend.emails.length
  assert.equal((await deliver('checkout.session.completed', paid(s, { collected_information: { shipping_details: null }, shipping_cost: null }))).status, 200)
  assert.ok(toShop().at(-1).text.includes('Pick up in store'))
  assert.ok(toCustomer().at(-1).text.includes('Pick it up at the shop'))
  assert.equal(resend.emails.length, before + 2)
})

test('checkout finished but not paid changes nothing', async () => {
  await open([item('Ray-Ban', 'RB2180', '601/71')])
  const s = lastSession()
  const before = resend.emails.length
  assert.equal((await deliver('checkout.session.completed', paid(s, { payment_status: 'unpaid' }))).status, 200)
  assert.deepEqual(await statuses(s.client_reference_id), ['pending'])
  assert.equal(resend.emails.length, before)
})

test('expired: the frames go back into stock, once', async () => {
  await setStock('RB4940', '601/87', 2)
  await open([item('Ray-Ban', 'RB4940', '601/87', 2)])
  const s = lastSession()
  assert.equal(await stock('RB4940', '601/87'), 0)
  const evt = { id: 'evt_expired_once' }
  assert.equal((await deliver('checkout.session.expired', { ...s, status: 'expired' }, evt)).status, 200)
  assert.equal((await deliver('checkout.session.expired', { ...s, status: 'expired' }, evt)).status, 200)
  assert.equal(await stock('RB4940', '601/87'), 2)
  assert.deepEqual(await statuses(s.client_reference_id), ['expired', 'expired'])
})

test('when the order email fails, Stripe\'s retry sends it; the sale is paid once', async () => {
  await open([item('Ray-Ban', 'RB4940', '671/87')])
  const s = lastSession()
  const before = resend.emails.length
  resend.failNext = 1
  const evt = { id: 'evt_email_retry' }
  assert.equal((await deliver('checkout.session.completed', paid(s), evt)).status, 500, 'Stripe is asked to try again')
  assert.deepEqual(await statuses(s.client_reference_id), ['paid'])
  assert.equal((await deliver('checkout.session.completed', paid(s), evt)).status, 200)
  assert.equal(resend.emails.length, before + 2)
  assert.equal(await stock('RB4940', '671/87'), 0)
})

test('when only the shop\'s email fails, Stripe\'s retry sends it and the customer still gets one confirmation', async () => {
  assert.equal((await open([item('Versace', 'VE2275', '1000/80')])).status, 200)
  const s = lastSession()
  const customerBefore = toCustomer().length, shopBefore = toShop().length
  let failed = false
  resend.answer = (e) => (e.to[0] === KEYS.ORDER_EMAIL_TO && !failed ? ((failed = true), 500) : undefined)
  const evt = { id: 'evt_shop_email_retry' }
  try {
    assert.equal((await deliver('checkout.session.completed', paid(s), evt)).status, 500)
    assert.equal((await deliver('checkout.session.completed', paid(s), evt)).status, 200)
  } finally { resend.answer = null }
  assert.equal(toCustomer().length, customerBefore + 1)
  assert.equal(toShop().length, shopBefore + 1)
})

test('when Resend refuses the customer\'s address, the order still goes through and the shop is told to hand over the terms on paper', async () => {
  assert.equal((await open([item('Versace', 'VE2286', '1002/87')])).status, 200)
  const s = lastSession()
  const customerBefore = toCustomer().length
  resend.answer = (e) => (e.to[0] === 'maria@example.com' ? 422 : undefined)
  try { assert.equal((await deliver('checkout.session.completed', paid(s))).status, 200) } finally { resend.answer = null }
  assert.deepEqual(await statuses(s.client_reference_id), ['paid'])
  assert.equal(toCustomer().length, customerBefore)
  assert.match(toShop().at(-1).subject, /needs attention/i)
  assert.ok(toShop().at(-1).text.includes('printed copy'))
})

test('a payment that comes after its hold was let go, with the frame sold meanwhile, tells the shop in the email', async () => {
  await open([item('Ray-Ban', 'RB4940', '6832/87')])
  const s = lastSession()
  await deliver('checkout.session.expired', { ...s, status: 'expired' })
  await setStock('RB4940', '6832/87', 0) // sold at the counter meanwhile
  assert.equal((await deliver('checkout.session.completed', paid(s))).status, 200)
  assert.match(toShop().at(-1).subject, /needs attention/i)
  assert.ok(toShop().at(-1).text.includes('RB4940 6832/87'))
})

test('the order page reads the session: paid, the customer\'s email, each frame with its price, delivery and the total', async () => {
  await open([item('Ray-Ban', 'RB4940', '6834/87')], { delivery: 'pickup' })
  const s = lastSession()
  stripe.sessions.set(s.id, paid(s, { collected_information: { shipping_details: null }, shipping_cost: null }))
  const r = await fetch(`${site.url}/api/checkout/status/?session_id=${s.id}`).then(json)
  assert.equal(r.status, 200)
  assert.deepEqual(r.body, { status: 'complete', paid: true, ref: refOf(s), email: 'maria@example.com', pickup: true, total: 157, delivery: 0, items: [{ name: 'Ray-Ban RB4940 Wayfarer Puffer 6834/87', quantity: 1, amount: 157 }] })
  assert.equal((await fetch(`${site.url}/api/checkout/status/?session_id=nonsense`)).status, 400)
})

test('letting a checkout go puts its frames back at once and closes its Stripe page; a paid one is left alone', async () => {
  const r = await open([item('Ray-Ban', 'RB3929', '001/S2')])
  const s = lastSession()
  assert.equal(r.body.session, s.id, 'the page learns which checkout it opened')
  assert.equal(await stock('RB3929', '001/S2'), 0)
  assert.equal((await release(s.id)).status, 200)
  assert.equal(await stock('RB3929', '001/S2'), 1)
  assert.deepEqual(await statuses(s.client_reference_id), ['expired'])
  assert.equal(stripe.sessions.get(s.id).status, 'expired')
  assert.equal((await release(s.id)).status, 200, 'again: nothing more to let go')
  assert.equal(await stock('RB3929', '001/S2'), 1)

  await open([item('Ray-Ban', 'RB3929', '001/S2')])
  const p = lastSession()
  stripe.sessions.set(p.id, paid(p))
  assert.equal((await release(p.id)).status, 200)
  assert.deepEqual(await statuses(p.client_reference_id), ['pending'], 'paid: the webhook settles it; nothing is let go')
  assert.equal(stripe.sessions.get(p.id).status, 'complete')
  assert.equal((await release('nonsense')).status, 400)
})

test('opening checkout again on the same device lets its last checkout go first, so a customer never blocks themselves', async () => {
  const first = await open([item('Ray-Ban', 'RB3928', '001/S2')])
  const s1 = lastSession()
  const again = await open([item('Ray-Ban', 'RB3928', '001/S2')], { replaces: first.body.session })
  assert.equal(again.status, 200)
  assert.equal(again.body.session, lastSession().id)
  assert.equal(stripe.sessions.get(s1.id).status, 'expired')
  assert.deepEqual(await statuses(s1.client_reference_id), ['expired'])
  assert.deepEqual(await statuses(lastSession().client_reference_id), ['pending'])
  assert.equal(await stock('RB3928', '001/S2'), 0, 'held once')
})

// Stripe.js as the checkout page meets it (js.stripe.com is answered here): the embedded page shows which checkout it opened.
const STRIPE_JS = `window.Stripe = Object.assign(function () {
  return { createEmbeddedCheckoutPage: async ({ fetchClientSecret }) => {
    const secret = await fetchClientSecret(); let at
    return {
      mount(el) { at = typeof el === 'string' ? document.querySelector(el) : el; at.innerHTML = '<iframe title="Stripe checkout" data-secret="' + secret + '"></iframe>' },
      unmount() {}, destroy() { if (at) at.innerHTML = '' },
    }
  } }
}, { version: 'endive' })`
async function shopper() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  await ctx.route('https://js.stripe.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: STRIPE_JS }))
  const page = await ctx.newPage()
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(e.message))
  return page
}
const fill = (page, storage) => page.evaluate((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)) }, storage)

test('Basket → Deliver to me: Stripe\'s page opens for the basket, held for the customer; a reload holds it once; back in the basket it is let go', async () => {
  const F = { slug: 'gucci-gg1331s-001', model: 'GG1331S', code: '001' }
  const page = await shopper()
  await page.goto(`${site.url}/b/en/shop/${F.slug}/`)
  await page.getByRole('button', { name: 'Add to basket' }).click()
  await page.goto(`${site.url}/b/en/basket/`)
  const deliver = page.getByRole('link', { name: /^Deliver to me/ })
  assert.ok((await deliver.innerText()).includes('€5'), 'the delivery fee, before choosing')
  assert.equal(await page.getByRole('link', { name: /^Pick up in store/ }).getAttribute('href'), '/b/en/checkout/?delivery=pickup')
  await deliver.click()
  await page.waitForURL(/\/b\/en\/checkout\/\?delivery=ship$/)
  const pay = page.locator('#pay iframe')
  await pay.waitFor()
  const s = lastSession()
  assert.equal(await pay.getAttribute('data-secret'), s.client_secret)
  assert.deepEqual(s.line_items.map((l) => l.price_data.product_data.name), ['Gucci GG1331S 001'])
  assert.ok(s.shipping_options, 'with delivery')
  for (const slug of ['terms', 'returns']) assert.equal(await page.locator(`main a[href="/b/en/${slug}/"]`).count(), 1, `checkout links to ${slug}`)
  assert.equal(await stock(F.model, F.code), 0)

  await page.reload()
  await page.waitForFunction((old) => { const f = document.querySelector('#pay iframe'); return f && f.dataset.secret !== old }, s.client_secret)
  const s2 = lastSession()
  assert.equal(await pay.getAttribute('data-secret'), s2.client_secret)
  assert.equal(stripe.sessions.get(s.id).status, 'expired')
  assert.equal(await stock(F.model, F.code), 0, 'held once')

  await page.getByRole('link', { name: 'Back to your basket' }).click()
  await page.locator('button[aria-label^="Add one"][disabled]').waitFor() // the stock is read, and the hold was let go first: not Sold out
  assert.equal(await page.getByRole('main').getByText('Sold out').count(), 0)
  assert.equal(await stock(F.model, F.code), 1)
  assert.equal(stripe.sessions.get(s2.id).status, 'expired')
  assert.deepEqual(page.errors, [])
  await page.context().close()
})

test('A frame sold since it went into the basket: the basket says so and offers no payment; the checkout page names it and holds nothing', async () => {
  const SOLD = { slug: 'versace-ve2297-1252-5', model: 'VE2297', code: '1252/5' }
  const OK = { slug: 'brikston-bs-41-0d', model: 'BS 41', code: '0D' }
  const page = await shopper()
  await page.goto(`${site.url}/b/en/shop/`)
  await fill(page, { 'kyrillou-basket': { [SOLD.slug]: 1, [OK.slug]: 1 } })
  await setStock(SOLD.model, SOLD.code, 0)
  await page.goto(`${site.url}/b/en/basket/`)
  await page.getByRole('listitem').filter({ hasText: SOLD.model }).getByText('Sold out').waitFor()
  await page.getByText('Take out the sold-out frames to pay online.').waitFor()
  assert.equal(await page.getByRole('link', { name: /^Deliver to me/ }).count(), 0)

  const sessions = stripe.sessions.size
  await page.goto(`${site.url}/b/en/checkout/?delivery=pickup`)
  const main = page.getByRole('main')
  await main.getByText('Just sold').waitFor()
  assert.ok((await main.innerText()).includes('Versace VE2297 1252/5'))
  assert.equal(await main.getByRole('link', { name: 'Back to your basket' }).getAttribute('href'), '/b/en/basket/')
  assert.equal(stripe.sessions.size, sessions)
  assert.equal(await stock(OK.model, OK.code), 1, 'nothing held')
  assert.deepEqual(page.errors, [])
  await page.context().close()
})

test('The order page: thank you, what was bought and the total, and the basket is emptied; an ended checkout says nothing was charged', async () => {
  await open([item('Jimmy Choo', 'JC4017', '3023/71')], { delivery: 'pickup' })
  const s = lastSession()
  stripe.sessions.set(s.id, paid(s, { collected_information: { shipping_details: null }, shipping_cost: null }))
  const page = await shopper()
  await page.goto(`${site.url}/b/en/shop/`)
  await fill(page, { 'kyrillou-basket': { 'jimmy-choo-jc4017-3023-71': 1 }, 'kyrillou-checkout': s.id })
  await page.goto(`${site.url}/b/en/checkout/done/?session_id=${s.id}`)
  await page.getByRole('heading', { name: 'Thank you, your order is in' }).waitFor()
  const text = await page.getByRole('main').innerText()
  for (const bit of ['Jimmy Choo JC4017', '€339', 'Nikodimou Mylona 24–28, Paphos', `Order ${refOf(s)}`]) assert.ok(text.includes(bit), bit)
  assert.equal(await page.getByRole('main').getByRole('link', { name: 'Withdraw from contract here' }).getAttribute('href'), `/b/en/withdraw/?order=${refOf(s)}`, 'the online withdrawal, with the order filled in')
  assert.equal(await page.locator('header a[href="/b/en/basket/"]').getAttribute('aria-label'), 'Basket', 'the basket is empty')
  assert.deepEqual(await page.evaluate(() => [localStorage.getItem('kyrillou-basket'), localStorage.getItem('kyrillou-checkout')]), [null, null])

  await open([item('Gucci', 'GG1331S', '005')])
  const e = lastSession()
  stripe.sessions.set(e.id, { ...e, status: 'expired' })
  await page.goto(`${site.url}/b/en/checkout/done/?session_id=${e.id}`)
  await page.getByText('This checkout has ended. Nothing was charged.').waitFor()
  assert.deepEqual(page.errors, [])
  await page.context().close()
})

test('The order page lists each frame with its price, and the delivery fee when there is one', async () => {
  const lines = [['Versace VE2287 1002/87', '24400', '1'], ['Ray-Ban RB2140 Original Wayfarer 901', '20900', '2']]
  const s = { id: 'cs_test_receipt', object: 'checkout.session', shipping_options: [{}], shipping_address_collection: { allowed_countries: ['CY'] },
    line_items: lines.map(([name, unit_amount, quantity]) => ({ price_data: { product_data: { name }, unit_amount }, quantity })) }
  stripe.sessions.set(s.id, paid(s))
  const page = await shopper()
  await page.goto(`${site.url}/b/en/checkout/done/?session_id=${s.id}`)
  await page.getByRole('heading', { name: 'Thank you, your order is in' }).waitFor()
  const rows = await page.getByRole('main').getByRole('listitem').allInnerTexts()
  assert.deepEqual(rows.map((r) => r.replace(/\s+/g, ' ').trim()), ['Versace VE2287 1002/87 €244', '2 × Ray-Ban RB2140 Original Wayfarer 901 €418', 'Delivery in Cyprus €5'])
  assert.ok((await page.getByRole('main').innerText()).includes('€667'), 'the total')
  assert.deepEqual(page.errors, [])
  await page.context().close()
})

// Withdrawing from a contract online (the law's "Withdraw from contract here" function): the API, then the page.
const withdraw = (body) => post('/api/withdraw/', body)
const withdrawals = async () => (await db.admin.query('select locale, name, email, order_ref, frames from public.withdrawals order by created_at, id')).rows
const W = { locale: 'el', name: 'Maria Georgiou', email: 'maria@example.com', order: 'KE-1A2B3C4D', frames: '' }

test('withdrawing online records it, emails the customer what they sent and when, and tells the shop', async () => {
  const before = resend.emails.length
  const r = await withdraw(W)
  assert.equal(r.status, 200)
  assert.ok(!Number.isNaN(Date.parse(r.body.at)), 'answers with the time it was received')
  assert.equal(r.body.emailed, true)
  assert.deepEqual((await withdrawals()).at(-1), { locale: 'el', name: 'Maria Georgiou', email: 'maria@example.com', order_ref: 'KE-1A2B3C4D', frames: '' })
  assert.equal(resend.emails.length, before + 2)
  const ack = toCustomer().at(-1)
  assert.deepEqual(ack.to, ['maria@example.com'])
  assert.equal(ack.subject, 'Λάβαμε την υπαναχώρησή σας από τη σύμβαση', 'a fixed subject: nothing the visitor typed')
  assert.equal(ack.reply_to, 'kirilloueyecare@gmail.com')
  for (const part of ['όλη η παραγγελία', 'KE-1A2B3C4D', 'Maria Georgiou', 'Kyrillou Eyecare', 'Αν δεν το στείλατε εσείς'])
    assert.ok(ack.text.includes(part), `the confirmation has ${part}`)
  const notice = toShop().at(-1)
  assert.equal(notice.reply_to, 'maria@example.com')
  assert.match(notice.subject, /withdrawal/i)
  for (const part of ['KE-1A2B3C4D', 'Maria Georgiou', 'maria@example.com', 'the whole order'])
    assert.ok(notice.text.includes(part), `the shop's notice has ${part}`)
})

test('a withdrawal sent with the cancel link pasted as its order is recorded and emailed with just the order number', async () => {
  assert.equal((await withdraw({ ...W, email: 'pasted@example.com', order: ' https://kyrilloueyecare.com/b/el/withdraw/?order=ke-1a2b3c4d ' })).status, 200)
  assert.equal((await withdrawals()).at(-1).order_ref, 'KE-1A2B3C4D')
  for (const e of [toCustomer().at(-1), toShop().at(-1)]) assert.ok(e.text.includes('KE-1A2B3C4D') && !e.text.includes('https://kyrilloueyecare.com/b/el/withdraw/'), e.subject)
  assert.ok(toShop().at(-1).subject.endsWith(': KE-1A2B3C4D'), toShop().at(-1).subject)
})

test('a withdrawal with a missing name, a bad email, no order or an unknown language is refused, and nothing is recorded or sent', async () => {
  const rows = (await withdrawals()).length, sent = resend.emails.length
  for (const bad of [{ name: '' }, { name: '   ' }, { email: 'maria' }, { email: 'maria@example' }, { order: '' }, { locale: 'de' }, { name: 'x'.repeat(201) }, { frames: 'x'.repeat(1001) }, { email: 5 }])
    assert.equal((await withdraw({ ...W, ...bad })).status, 400, JSON.stringify(bad).slice(0, 60))
  assert.equal((await fetch(`${site.url}/api/withdraw/`, { method: 'POST', body: 'not json' })).status, 400)
  assert.equal((await withdrawals()).length, rows)
  assert.equal(resend.emails.length, sent)
})

test('one address can withdraw three times a day online; the fourth is told to email, call or come in', async () => {
  for (let i = 0; i < 3; i++) assert.equal((await withdraw({ ...W, email: 'many@example.com', order: `KE-0000000${i}` })).status, 200)
  const r = await withdraw({ ...W, email: 'Many@Example.com' })
  assert.equal(r.status, 429)
  assert.equal(r.body.error, 'too_many')
})

test('the withdrawal form: the order number comes from the link, it checks the fields, shows the statement to confirm, then the confirmation; nothing spills over on a 320px phone', async () => {
  const page = await shopper()
  await page.setViewportSize({ width: 320, height: 640 })
  const LONG = 'bartholomew.fitzgerald@northwind-industries-holdings.example.com'
  await page.goto(`${site.url}/b/en/withdraw/?order=KE-1A2B3C4D`)
  await page.getByRole('heading', { level: 1, name: 'Withdraw from contract' }).waitFor()
  assert.equal(await page.getByLabel('Order number').inputValue(), 'KE-1A2B3C4D')
  await page.getByRole('button', { name: 'Continue' }).click()
  const name = page.getByLabel('Your name')
  assert.equal(await name.getAttribute('aria-invalid'), 'true')
  assert.ok(await name.evaluate((e) => e === document.activeElement), 'the first field to fix has focus')
  await page.getByText('Fill this in.').first().waitFor()
  await name.fill('Aleksandra Wiśniewska-Kowalczyk')
  await page.getByLabel('Your email address').fill('not an email')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByText('Check this email address.').waitFor()
  await page.getByLabel('Your email address').fill(LONG)
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('heading', { name: 'Check what you are sending' }).waitFor()
  const statement = page.locator('[data-statement]')
  for (const part of ['the whole order', 'KE-1A2B3C4D', 'Aleksandra Wiśniewska-Kowalczyk', LONG, 'Kyrillou Eyecare'])
    assert.ok((await statement.innerText()).includes(part), `the statement shows ${part}`)
  await page.getByRole('button', { name: 'Change' }).click()
  assert.equal(await page.getByLabel('Your name').inputValue(), 'Aleksandra Wiśniewska-Kowalczyk', 'Change keeps what was typed')
  await page.getByLabel('Which frames are you returning?').fill('Ray-Ban RB2180 710/73')
  await page.getByRole('button', { name: 'Continue' }).click()
  assert.ok((await statement.innerText()).includes('Ray-Ban RB2180 710/73'))
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('[data-statement] *')].every((e) => e.scrollWidth <= e.clientWidth + 1))
  assert.ok(await fits(), 'the statement fits a 320px phone')
  await page.getByRole('button', { name: 'Confirm withdrawal' }).click()
  await page.getByRole('heading', { name: 'Your withdrawal is received' }).waitFor()
  const done = await page.locator('main').innerText()
  assert.match(done, /Received on .+ at \d\d:\d\d, Cyprus time\./)
  assert.ok(done.includes(`We have emailed a confirmation to ${LONG}.`))
  assert.ok(await fits(), 'the confirmation fits a 320px phone')
  assert.deepEqual((await withdrawals()).at(-1), { locale: 'en', name: 'Aleksandra Wiśniewska-Kowalczyk', email: LONG, order_ref: 'KE-1A2B3C4D', frames: 'Ray-Ban RB2180 710/73' })
  assert.deepEqual(page.errors, [])
  await page.context().close()
})

test('the withdrawal form keeps just the order number from a pasted link, lists frames typed one per line with commas, and shows every line typed', async () => {
  const page = await shopper()
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto(`${site.url}/b/en/withdraw/`)
  const order = page.getByLabel('Order number')
  // A phone keyboard neither types notes in capitals nor "corrects" an order number.
  assert.deepEqual(await order.evaluate((e) => [e.getAttribute('autocapitalize'), e.getAttribute('autocorrect'), e.getAttribute('spellcheck')]), [null, 'off', 'false'])
  await page.getByLabel('Your name').fill('Jo')
  await page.getByLabel('Your email address').fill('jo.pasted@example.com')
  await order.fill('https://kyrilloueyecare.com/b/ru/withdraw/?order=ke-1a2b3c4d')
  const frames = page.getByLabel('Which frames are you returning?')
  await frames.fill('Ray-Ban RB2180 710/73\nGucci GG1331S 001\nVersace VE2287 1002/87\nMiu Miu MU 09WS 1AB5S0')
  assert.ok(await frames.evaluate((e) => e.scrollHeight <= e.clientHeight + 1), 'all four lines show in the box')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('heading', { name: 'Check what you are sending' }).waitFor()
  const statement = await page.locator('[data-statement]').innerText()
  assert.ok(statement.includes('goods: Ray-Ban RB2180 710/73, Gucci GG1331S 001, Versace VE2287 1002/87, Miu Miu MU 09WS 1AB5S0.'), statement)
  assert.ok(statement.includes('KE-1A2B3C4D') && !statement.includes('https://'), 'just the order number')
  await page.getByRole('button', { name: 'Confirm withdrawal' }).click()
  await page.getByRole('heading', { name: 'Your withdrawal is received' }).waitFor()
  assert.equal((await withdrawals()).at(-1).order_ref, 'KE-1A2B3C4D')
  assert.deepEqual(page.errors, [])
  await page.context().close()
})

test("when a withdrawal can't be sent, the reason and the buttons show on screen even if Confirm was tapped at the bottom of a small phone", async () => {
  const page = await shopper()
  await page.setViewportSize({ width: 320, height: 640 })
  await page.route('**/api/withdraw/', (r) => r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: 'too_many' }) }))
  await page.goto(`${site.url}/b/en/withdraw/?order=KE-1A2B3C4D`)
  await page.getByLabel('Your name').fill('Aleksandra Wiśniewska-Kowalczyk')
  await page.getByLabel('Your email address').fill('bartholomew.fitzgerald@northwind-industries-holdings.example.com')
  await page.getByRole('button', { name: 'Continue' }).click()
  const confirm = page.getByRole('button', { name: 'Confirm withdrawal' })
  // Scrolled just far enough to see the button at the bottom edge, as a thumb does.
  await confirm.evaluate((e) => e.scrollIntoView({ block: 'end' }))
  await confirm.click()
  const reason = page.getByText("We can't take more cancellations online today.", { exact: false })
  await reason.waitFor()
  // The page scrolls smoothly (instantly when motion is reduced), so wait for it to come to rest.
  const onScreen = async (el) => { const b = await el.boundingBox(); return b.y >= 0 && b.y + b.height <= 640 }
  for (let i = 0; i < 40 && !((await onScreen(reason)) && (await onScreen(confirm))); i++) await page.waitForTimeout(50)
  for (const [what, el] of [['the reason', reason], ['Confirm', confirm]]) {
    const b = await el.boundingBox()
    assert.ok(b.y >= 0 && b.y + b.height <= 640, `${what} is on screen (${Math.round(b.y)}–${Math.round(b.y + b.height)} of 640)`)
  }
  await page.context().close()
})

test('when the withdrawal can\'t be taken online, the page says what to do instead and keeps the statement to try again', async () => {
  const page = await shopper()
  let answer = 429
  await page.route('**/api/withdraw/', (r) => r.fulfill({ status: answer, contentType: 'application/json', body: JSON.stringify({ error: answer === 429 ? 'too_many' : 'oops' }) }))
  await page.goto(`${site.url}/b/en/withdraw/`)
  await page.getByLabel('Your name').fill('Jo')
  await page.getByLabel('Your email address').fill('jo@example.com')
  await page.getByLabel('Order number').fill('Bought on 2 December, a Gucci frame')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Confirm withdrawal' }).click()
  await page.getByText("We can't take more cancellations online today.", { exact: false }).waitFor()
  answer = 500
  await page.getByRole('button', { name: 'Confirm withdrawal' }).click()
  await page.getByText("Your withdrawal didn't go through.", { exact: false }).waitFor()
  assert.ok(await page.getByRole('button', { name: 'Confirm withdrawal' }).isEnabled(), 'they can try again')
  await page.context().close()
})
