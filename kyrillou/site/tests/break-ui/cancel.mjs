// The break-ui check for what came with online cancellation: the cancel form's three steps, the order page's reference
// and cancel button, the returns page's button, the footer link, and the four emails, drawn as a phone's mail app shows
// plain text. Dev only; nothing here is part of the site. Run after `npm run build:fixture`:
//   NODE_PATH=$(npm root -g) node tests/break-ui/cancel.mjs <dir> → <dir>/<state>/<screen>.webp, <dir>/shots.json, <dir>/problems.json
// The data goes in where the real data does: what a visitor types, the answers of the site's API (stood in for in the
// browser), Stripe's session (for the order emails), and the real cancel API on a test Postgres (for the cancel emails).
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import sharp from 'sharp'
import { startDb } from '../db/pg.mjs'
import { startFakeResend } from '../e2e/fake-stripe.mjs'
import { startFakeSupabase } from '../e2e/fake-supabase.mjs'
import { startSite } from '../serve.mjs'
import { customerEmail, orderEmail } from '../../src/server/order-email.ts'
const { chromium } = createRequire(import.meta.url)('playwright')

const dir = process.argv[2] ?? 'break-ui-cancel'
const KEYS = { SUPABASE_SECRET_KEY: 'sb_secret_test-only', RESEND_API_KEY: 're_test_fixture', RESEND_API_URL: 'http://127.0.0.1:12112', ORDER_EMAIL_TO: 'orders@example.com' }
const FROM = 'Kyrillou Eyecare <orders@kyrilloueyecare.com>'

// What a visitor types into the cancel form, and what the cancel API answers.
const INPUT = {
  demo: { name: 'Maria Georgiou', email: 'maria@example.com', order: 'KE-1A2B3C4D', frames: '' },
  // the whole link pasted into the order box, and one frame per line, as people fill a text box
  worst: { name: 'Aleksandra Wiśniewska-Kowalczyk', email: 'bartholomew.fitzgerald@northwind-industries-holdings.example.com', order: 'https://kyrilloueyecare.com/b/ru/withdraw/?order=KE-1A2B3C4D', frames: 'Ray-Ban RB2180 710/73\nGucci GG1331S 001\nVersace VE2287 1002/87\nMiu Miu MU 09WS 1AB5S0' },
  one: { name: 'Jo', email: 'a@b.test', order: 'KE-0000AB12', frames: 'Ray-Ban RB2180 710/73' },
}
const RECEIVED = {
  demo: { at: '2026-12-17T08:05:00Z', emailed: true },
  worst: { at: '2026-12-31T22:30:00Z', emailed: false }, // 00:30 on New Year's Day in Cyprus, and Resend down
  one: { at: '2026-07-01T06:07:00Z', emailed: true }, // summer time
}
// The order page's answer from the site's status API.
const ORDER = {
  demo: { status: 'complete', paid: true, ref: 'KE-1A2B3C4D', email: 'maria@example.com', pickup: false, total: 389, delivery: 5, items: [{ name: 'Ray-Ban RB2180 710/73', quantity: 1, amount: 175 }, { name: 'Ray-Ban RB2198 Bill 901/56', quantity: 1, amount: 209 }] },
  // a payment the site didn't start (a Stripe payment link): no order reference
  worst: { status: 'complete', paid: true, ref: null, email: 'bartholomew.fitzgerald@northwind-industries-holdings.example.com', pickup: false, total: 4943, delivery: 5, items: [{ name: 'Ray-Ban RB4940 Wayfarer Puffer 6834/87', quantity: 12, amount: 1884 }, { name: 'Jimmy Choo JC4020B 3006/66', quantity: 1, amount: 650 }, { name: 'Versace VE2308D 1526/80', quantity: 2, amount: 558 }, { name: 'Gucci GG1331S 001', quantity: 5, amount: 1846 }] },
  one: { status: 'complete', paid: true, ref: 'KE-0000AB12', email: 'a@b.test', pickup: true, total: 157, delivery: 0, items: [{ name: 'Ray-Ban RB4940 Wayfarer Puffer 6834/87', quantity: 1, amount: 157 }] },
}
// The paid Stripe sessions and orders behind the two order emails.
const line = (brand, model, model_name, color_code, quantity, price_eur) => ({ brand, model, model_name, color_code, quantity, price_eur })
const session = ({ locale, name, email, ship, lines, livemode = false }) => ({
  id: `cs_test_${locale}${lines.length}`, client_reference_id: '1a2b3c4d-0000-4000-8000-000000000abc', locale, livemode, payment_status: 'paid',
  customer_details: { name, email, phone: '+35799123456' },
  collected_information: { shipping_details: ship ? { name, address: { ...ship, country: 'CY', state: null } } : null },
  shipping_cost: ship ? { amount_total: 500 } : null,
  amount_total: lines.reduce((t, l) => t + Math.round(l.price_eur * 100) * l.quantity, 0) + (ship ? 500 : 0),
})
// Each state's sale: the customer, where it goes, the frames (12 of one, and one sold before the payment came in the worst case).
const SALE = {
  demo: { locale: 'el', name: 'Maria Georgiou', email: 'maria@example.com', ship: { line1: '12 Ledras Street', line2: null, city: 'Nicosia', postal_code: '1011' }, lines: [line('Ray-Ban', 'RB2180', null, '710/73', 1, 175), line('Ray-Ban', 'RB2198', 'Bill', '901/56', 1, 209)], oversold: [] },
  worst: { locale: 'el', name: 'Χαραλαμπία Παπαχριστοδούλου-Κωνσταντινίδου', email: 'bartholomew.fitzgerald@northwind-industries-holdings.example.com', livemode: true, ship: { line1: 'Λεωφόρος Αρχιεπισκόπου Μακαρίου Γ΄ 284, Διαμέρισμα 302', line2: 'Κτίριο Β, Κοινότητα Μέσα Γειτονιά', city: 'Λεμεσός', postal_code: '4002' }, lines: [line('Ray-Ban', 'RB4940', 'Wayfarer Puffer', '6834/87', 12, 157), line('Jimmy Choo', 'JC4020B', null, '3006/66', 1, 650), line('Versace', 'VE2308D', null, '1526/80', 1, 279), line('Gucci', 'GG1331S', null, '001', 1, 369.2)], oversold: [{ brand: 'Jimmy Choo', model: 'JC4020B', color_code: '3006/66' }] },
  empty: { locale: 'en', name: 'Maria Georgiou', email: 'maria@example.com', ship: null, lines: [], oversold: [] }, // a payment that matches no order
  one: { locale: 'ru', name: 'Jo', email: 'a@b.test', ship: null, lines: [line('Ray-Ban', 'RB4940', 'Wayfarer Puffer', '6834/87', 1, 157)], oversold: [] },
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
// A plain-text email as a phone's mail app shows it: the subject and who it's from on top, then the text, wrapped.
const mailPage = (e) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
body{margin:0;background:#fff;color:#1d1d1f;font:16px/1.45 -apple-system,system-ui,"Segoe UI",Roboto,sans-serif}
header{padding:14px 16px;border-bottom:1px solid #e3e3e3;font-size:14px;color:#6e6e73}header b{color:#1d1d1f;font-weight:600}
h1{font-size:19px;line-height:1.3;margin:0 0 8px;color:#1d1d1f}pre{margin:0;padding:16px;font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}
</style><header><h1>${esc(e.subject)}</h1><div><b>From</b> ${esc(e.from)}</div><div><b>To</b> ${esc(e.to)}</div>${e.reply_to ? `<div><b>Reply to</b> ${esc(e.reply_to)}</div>` : ''}</header><pre>${esc(e.text)}</pre>`

const shots = {}
const problems = []
async function save(state, screen, png) {
  mkdirSync(path.join(dir, state), { recursive: true })
  await sharp(png).webp({ quality: 82 }).toFile(path.join(dir, state, `${screen}.webp`))
  ;(shots[state] ??= []).push(screen)
}

const db = await startDb(54335)
const apiDb = await db.connect()
const api = await startFakeSupabase(54321, apiDb, {}, { secretKey: KEYS.SUPABASE_SECRET_KEY })
const resend = await startFakeResend(12112, KEYS.RESEND_API_KEY)
const site = await startSite({ dist: '.next-fixture', port: 4799, env: KEYS })
const browser = await chromium.launch()
async function page(width, height, state, screen, { offline = false } = {}) {
  const p = await browser.newPage({ viewport: { width, height } })
  p.setDefaultTimeout(15000)
  const note = (kind, text) => problems.push({ state, screen, kind, text })
  p.on('pageerror', (e) => note('page error', e.message))
  p.on('console', (m) => m.type() === 'error' && note('console error', m.text()))
  p.on('requestfailed', (r) => !offline && !/maps\.google/.test(r.url()) && note('failed request', `${r.url()} ${r.failure()?.errorText}`))
  return p
}
const step = async (fn, state, screen) => {
  try { await fn() } catch (e) { problems.push({ state, screen, kind: 'script', text: e.message.split('\n')[0] }) }
}

try {
  // The cancel form, step by step.
  for (const state of ['demo', 'worst', 'empty', 'one']) {
    const input = INPUT[state]
    const fill = async (p) => {
      if (!input) return
      await p.locator('#w-name').fill(input.name)
      await p.locator('#w-email').fill(input.email)
      await p.locator('#w-order').fill(input.order)
      await p.locator('#w-frames').fill(input.frames)
    }
    const open = async (p, l, answer) => {
      await p.route('**/api/withdraw/', (r) => (answer === 'offline' ? r.abort('internetdisconnected') : r.fulfill({ status: answer?.status ?? 200, contentType: 'application/json', body: JSON.stringify(answer?.body ?? RECEIVED[state]) })))
      await p.goto(`${site.url}/b/${l}/withdraw/${state === 'demo' ? '?order=KE-1A2B3C4D' : ''}`, { waitUntil: 'domcontentloaded' })
      await p.locator('#w-name').waitFor()
    }
    await step(async () => {
      const p = await page(320, 640, state, 'wd-form-phone')
      await open(p, 'ru')
      await fill(p)
      if (state === 'empty') await p.locator('form button[type=submit]').click()
      await save(state, 'wd-form-phone', await p.locator('main').screenshot())
      await p.close()
    }, state, 'wd-form-phone')
    if (!input) continue
    for (const [screen, l, w, h] of [['wd-check-phone', 'ru', 320, 640], ['wd-check-desktop', 'en', 1280, 800], ...(state === 'worst' ? [['wd-zoom200', 'en', 640, 400]] : [])]) {
      await step(async () => {
        const p = await page(w, h, state, screen)
        await open(p, l)
        await fill(p)
        await p.locator('form button[type=submit]').click()
        await p.locator('[data-statement]').waitFor()
        await save(state, screen, await p.locator('main').screenshot())
        await p.close()
      }, state, screen)
    }
    await step(async () => {
      const p = await page(390, 760, state, 'wd-done-phone')
      await open(p, 'el')
      await fill(p)
      await p.locator('form button[type=submit]').click()
      await p.locator('main section button').first().click()
      await p.locator('main h1[tabindex]').waitFor()
      await save(state, 'wd-done-phone', await p.locator('main').screenshot())
      await p.close()
    }, state, 'wd-done-phone')
    if (state === 'demo' || state === 'worst') {
      await step(async () => {
        const p = await page(320, 640, state, 'wd-problem-phone', { offline: state === 'worst' })
        await open(p, 'ru', state === 'demo' ? { status: 429, body: { error: 'too_many' } } : 'offline')
        await fill(p)
        await p.locator('form button[type=submit]').click()
        await p.locator('main section button').first().click()
        await p.locator('[role=alert]:not(:empty)').waitFor()
        await save(state, 'wd-problem-phone', await p.locator('main').screenshot())
        await p.close()
      }, state, 'wd-problem-phone')
    }
  }

  // The order page after paying: its reference and the cancel button.
  for (const state of ['demo', 'worst', 'one']) {
    for (const [screen, l, w, h] of [['order-ref-phone', 'ru', 320, 640], ['order-ref-desktop', 'en', 1280, 800]]) {
      await step(async () => {
        const p = await page(w, h, state, screen)
        await p.route('**/api/checkout/status/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ORDER[state]) }))
        await p.goto(`${site.url}/b/${l}/checkout/done/?session_id=cs_test_break`, { waitUntil: 'domcontentloaded' })
        await p.locator(`main a[href^="/b/${l}/withdraw/"]`).waitFor()
        await save(state, screen, await p.locator('main').screenshot())
        await p.close()
      }, state, screen)
    }
  }

  // The returns page's button and the footer link: the same with any data.
  await step(async () => {
    const p = await page(320, 640, 'demo', 'returns-cancel-phone')
    await p.goto(`${site.url}/b/ru/returns/`, { waitUntil: 'domcontentloaded' })
    await save('demo', 'returns-cancel-phone', await p.locator('main a[href="/b/ru/withdraw/"]').locator('xpath=ancestor::section[1]').screenshot())
    await p.close()
  }, 'demo', 'returns-cancel-phone')
  await step(async () => {
    const p = await page(320, 640, 'demo', 'footer-phone')
    await p.goto(`${site.url}/b/el/terms/`, { waitUntil: 'domcontentloaded' })
    const footer = p.locator('footer a[href="/b/el/withdraw/"]').locator('xpath=ancestor::nav[1]')
    await footer.scrollIntoViewIfNeeded()
    await save('demo', 'footer-phone', await footer.screenshot())
    await p.close()
  }, 'demo', 'footer-phone')

  // The emails. The order emails from the real email code; the cancel emails through the real cancel API.
  const mail = async (state, screen, e) => {
    const p = await page(390, 760, state, screen)
    await p.setContent(mailPage(e))
    await save(state, screen, await p.screenshot({ fullPage: true }))
    await p.close()
  }
  const status = { demo: 'sent', worst: 'refused', empty: 'sent', one: 'sent' } // worst: Resend refused the customer's address
  for (const [state, sale] of Object.entries(SALE)) {
    const s = session(sale), order = { lines: sale.lines, oversold: sale.oversold }
    await step(() => mail(state, 'email-shop-order', { from: FROM, to: KEYS.ORDER_EMAIL_TO, reply_to: s.customer_details.email, ...orderEmail(s, order, status[state]) }), state, 'email-shop-order')
    if (order.lines.length) await step(() => mail(state, 'email-customer', { from: FROM, to: s.customer_details.email, reply_to: 'kirilloueyecare@gmail.com', ...customerEmail(s, order) }), state, 'email-customer')
  }
  for (const [state, locale] of [['demo', 'el'], ['worst', 'ru'], ['one', 'en']]) {
    const before = resend.emails.length
    const r = await fetch(`${site.url}/api/withdraw/`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ locale, ...INPUT[state] }) })
    if (r.status !== 200) problems.push({ state, screen: 'email-ack', kind: 'api', text: `${r.status} ${await r.text()}` })
    const [ack, notice] = [resend.emails.slice(before).find((e) => e.to[0] !== KEYS.ORDER_EMAIL_TO), resend.emails.slice(before).find((e) => e.to[0] === KEYS.ORDER_EMAIL_TO)]
    if (ack) await step(() => mail(state, 'email-ack', { ...ack, to: ack.to[0] }), state, 'email-ack')
    if (notice) await step(() => mail(state, 'email-shop-withdrawal', { ...notice, to: notice.to[0] }), state, 'email-shop-withdrawal')
  }
} finally {
  writeFileSync(path.join(dir, 'shots.json'), JSON.stringify(shots))
  writeFileSync(path.join(dir, 'problems.json'), JSON.stringify(problems, null, 1))
  await browser.close()
  await site.stop()
  resend.close()
  api.close()
  await apiDb.end?.()
  await db.stop?.()
  console.log('shots', Object.fromEntries(Object.entries(shots).map(([k, v]) => [k, v.length])), 'problems', problems.length)
}

