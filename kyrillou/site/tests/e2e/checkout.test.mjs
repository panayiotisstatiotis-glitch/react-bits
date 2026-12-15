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

test('paid: the sales become paid and the owner gets one email with the customer, delivery and frames; the same event again changes nothing', async () => {
  await open([item('Ray-Ban', 'RB2180', '710/73'), item('Ray-Ban', 'RB2198', '901/56')])
  const s = lastSession()
  const evt = { id: 'evt_paid_once' }
  assert.equal((await deliver('checkout.session.completed', paid(s), evt)).status, 200)
  assert.deepEqual(await statuses(s.client_reference_id), ['paid', 'paid'])
  assert.equal(resend.emails.length, 1)
  const e = resend.emails[0]
  assert.deepEqual(e.to, ['orders@example.com'])
  assert.match(e.subject, /^\[TEST\] New order/)
  for (const part of ['Maria Georgiou', 'maria@example.com', '+35799123456', '12 Ledras Street', '1011 Nicosia', 'Ray-Ban RB2180', '710/73', 'Ray-Ban RB2198 Bill', '901/56', 'Delivery: €5', 'Total paid: €389'])
    assert.ok(e.text.includes(part), `the email has ${part}`)
  assert.equal(e.idempotencyKey, `order-${s.id}`)
  assert.equal((await deliver('checkout.session.completed', paid(s), evt)).status, 200)
  assert.equal(resend.emails.length, 1)
  assert.deepEqual(await statuses(s.client_reference_id), ['paid', 'paid'])
})

test('a pickup order says so in the email', async () => {
  await open([item('Ray-Ban', 'RB2238', '901/71')], { delivery: 'pickup' })
  const s = lastSession()
  const before = resend.emails.length
  assert.equal((await deliver('checkout.session.completed', paid(s, { collected_information: { shipping_details: null }, shipping_cost: null }))).status, 200)
  assert.ok(resend.emails.at(-1).text.includes('Pick up in store'))
  assert.equal(resend.emails.length, before + 1)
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
  assert.equal(resend.emails.length, before + 1)
  assert.equal(await stock('RB4940', '671/87'), 0)
})

test('a payment that comes after its hold was let go, with the frame sold meanwhile, tells the shop in the email', async () => {
  await open([item('Ray-Ban', 'RB4940', '6832/87')])
  const s = lastSession()
  await deliver('checkout.session.expired', { ...s, status: 'expired' })
  await setStock('RB4940', '6832/87', 0) // sold at the counter meanwhile
  assert.equal((await deliver('checkout.session.completed', paid(s))).status, 200)
  assert.match(resend.emails.at(-1).subject, /needs attention/i)
  assert.ok(resend.emails.at(-1).text.includes('RB4940 6832/87'))
})

test('the order page reads the session: paid, the customer\'s email, each frame with its price, delivery and the total', async () => {
  await open([item('Ray-Ban', 'RB4940', '6834/87')], { delivery: 'pickup' })
  const s = lastSession()
  stripe.sessions.set(s.id, paid(s, { collected_information: { shipping_details: null }, shipping_cost: null }))
  const r = await fetch(`${site.url}/api/checkout/status/?session_id=${s.id}`).then(json)
  assert.equal(r.status, 200)
  assert.deepEqual(r.body, { status: 'complete', paid: true, email: 'maria@example.com', pickup: true, total: 157, delivery: 0, items: [{ name: 'Ray-Ban RB4940 Wayfarer Puffer 6834/87', quantity: 1, amount: 157 }] })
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
  for (const bit of ['Jimmy Choo JC4017', '€339', 'Nikodimou Mylona 24–28, Paphos']) assert.ok(text.includes(bit), bit)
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
