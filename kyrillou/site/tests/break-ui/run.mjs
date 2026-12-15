// The break-ui check for site B (home page, shop, basket, checkout, order page) and the staff admin: the same pages on
// the demo data and on the worst realistic data (worst.mjs), screenshotted side by side. Dev only; nothing here is part
// of the site.
//   node tests/break-ui/run.mjs build          → .next-worst/ (worst frame list) and .next-empty/ (no frames), next to .next-fixture/
//   node tests/break-ui/run.mjs shots <dir> [state…] → <dir>/<state>/<screen>.webp, <dir>/shots.json, <dir>/problems.json
// The data goes in where the real data does: the frame list the site is built from, the database (a test Postgres
// behind the test stand-in for Supabase's API), the basket stored on the device, and Stripe (its test stand-in).
// problems.json lists every page error, console error, failed request and HTTP error the pages met (the map aside).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { startDb } from '../db/pg.mjs'
import { startFakeResend, startFakeStripe } from '../e2e/fake-stripe.mjs'
import { startFakeSupabase } from '../e2e/fake-supabase.mjs'
import { startSite } from '../serve.mjs'
import { BASKET, FRAMES, INACTIVE, STAFF, STOCK, sales, slugOf } from './worst.mjs'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const [cmd, dir = 'break-ui-shots'] = process.argv.slice(2)
const tmp = mkdtempSync(path.join(tmpdir(), 'kyrillou-break-'))
const json = (name, value) => { const p = path.join(tmp, name); writeFileSync(p, JSON.stringify(value)); return p }

if (cmd === 'build') {
  execFileSync('node', ['scripts/build-fixture.mjs', json('worst.json', FRAMES), '.next-worst'], { stdio: 'inherit' })
  // An empty shop list cannot go through the sample-photo build, so the site is built on its own.
  try {
    execFileSync(path.join('node_modules', '.bin', 'next'), ['build'], { stdio: 'inherit', env: { ...process.env, NEXT_DIST_DIR: '.next-empty', FRAMES_DATA: json('empty.json', []), FRAME_PHOTOS: json('photos.json', {}), NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test-only' } })
    console.log('empty build → .next-empty/')
  } catch {
    console.log('EMPTY BUILD FAILED: the site cannot be built with no frames on the list')
  }
}

if (cmd === 'shots') {
  const ELENI = { id: '00000000-0000-4000-8000-000000000001', email: 'eleni@example.com', password: 'demo-pass-1', name: 'Eleni' }
  const demoFrame = 'versace-ve2287-1002-87'
  const KEYS = {
    SUPABASE_SECRET_KEY: 'sb_secret_test-only', STRIPE_SECRET_KEY: 'sk_test_fixture', STRIPE_WEBHOOK_SECRET: 'whsec_fixture',
    STRIPE_API_BASE: 'http://127.0.0.1:12111', RESEND_API_KEY: 're_test_fixture', RESEND_API_URL: 'http://127.0.0.1:12112', ORDER_EMAIL_TO: 'orders@example.com',
  }
  // Stripe.js as the checkout tests stand it in, drawing a plain panel where Stripe's payment form goes.
  const STRIPE_JS = `window.Stripe = Object.assign(function () {
    return { createEmbeddedCheckoutPage: async ({ fetchClientSecret }) => {
      await fetchClientSecret(); let at
      return {
        mount(el) { at = typeof el === 'string' ? document.querySelector(el) : el; at.innerHTML = '<div style="height:560px;display:grid;place-items:center;background:#fff;font:15px system-ui;color:#777">Stripe payment form (test stand-in)</div>' },
        unmount() {}, destroy() { if (at) at.innerHTML = '' },
      }
    } }
  }, { version: 'endive' })`
  // An order line as Stripe gives it back: the frame's name as checkout sends it (with its colour code), its price, how many.
  const real = JSON.parse(readFileSync('src/content/frames.json', 'utf8'))
  const line = (list, model, code, quantity = 1) => {
    const f = list.find((x) => x.model === model && x.color_code === code)
    return [[f.brand, f.model, f.model_name, f.color_code].filter(Boolean).join(' '), f.price_eur, quantity]
  }
  // What each state puts in the database, the basket and Stripe, and which frames its pages show.
  const STATES = {
    demo: { build: '.next-fixture', staff: [ELENI], basket: { [demoFrame]: 1, 'ray-ban-rb2140-901': 1 }, long: demoFrame, bare: 'gucci-gg1802s-005', search: 'Versace', sell: 'VE2287',
      order: [line(real, 'VE2287', '1002/87'), line(real, 'RB2140', '901')], failed: true, refund: true, home: true },
    worst: { build: '.next-worst', staff: STAFF, basket: BASKET, long: slugOf(FRAMES[0]), bare: slugOf(FRAMES[1]), search: 'Dolce', sell: 'DG4467B',
      order: [line(FRAMES, 'DG6194', '1356/6G'), line(FRAMES, 'DG4467B', '3417/8G', 12), line(FRAMES, 'RB3016', 'W0365'), line(FRAMES, 'CH0104S', '001', 2), line(FRAMES, 'PS 01US', 'DG008F', 2)],
      refund: true, zoom: true, badge: { [slugOf(FRAMES.find((f) => f.model === 'DG4467B'))]: 148 } },
    empty: existsSync('.next-empty/BUILD_ID') ? { build: '.next-empty', staff: [ELENI], basket: {} } : { build: '.next-fixture', staff: [ELENI], basket: {}, adminOnly: true },
    one: { build: '.next-fixture', staff: [ELENI], basket: { 'ray-ban-rb2140-901': 1 }, adminOnly: true, search: 'RB2140', sell: 'RB2140' },
  }
  async function fill(db, state) {
    const q = (sql, p) => db.query(sql, p)
    for (const s of state.staff) {
      await q('insert into auth.users (id, email) values ($1, $2)', [s.id, s.email])
      await q('insert into public.staff (user_id, name) values ($1, $2)', [s.id, s.name])
    }
    if (state === STATES.worst) {
      await q('delete from public.frames')
      for (const f of FRAMES) {
        await q('insert into public.frames (brand, model, model_name, color_code, color_description, size, price_eur, compare_at_price_eur, stock, active) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
          [f.brand, f.model, f.model_name || null, f.color_code, f.color_description || null, f.size, f.price_eur, f.compare_at_price_eur, STOCK[slugOf(f)] ?? 1, !INACTIVE.includes(slugOf(f))])
      }
      const ids = Object.fromEntries((await q('select id, brand, model, color_code from public.frames')).rows.map((r) => [slugOf(r), r.id]))
      for (const s of sales()) await q('insert into public.sales (frame_id, channel, price_eur, staff_user_id, status, created_at) values ($1, $2, $3, $4, $5, $6)', [ids[s.slug], s.channel, s.price, s.staff, s.status, s.at])
      // The newest online sale was paid after its hold had ended, with none left: the shop has to refund it or find one.
      await q("update public.sales set oversold = true where id = (select id from public.sales where status = 'paid' order by created_at desc limit 1)")
    }
    if (state === STATES.demo) {
      const id = async (model, code) => (await q('select id from public.frames where model = $1 and color_code = $2', [model, code])).rows[0].id
      const rows = [['VE2287', '1002/87', 'store', 'store', 244], ['RB2140', '901', 'online', 'paid', 169], ['GG1802S', '005', 'store', 'cancelled', 410], ['RB3025', '001/58', 'store', 'store', 199]]
      for (const [i, [m, c, channel, status, price]] of rows.entries()) {
        await q('insert into public.sales (frame_id, channel, price_eur, staff_user_id, status, created_at) values ($1, $2, $3, $4, $5, now() - $6 * interval \'5 hours\')', [await id(m, c), channel, price, channel === 'store' ? ELENI.id : null, status, i + 1])
      }
    }
    if (state === STATES.empty) await q('delete from public.frames')
    if (state === STATES.one) {
      await q("delete from public.frames where not (model = 'RB2140' and color_code = '901')")
      await q("insert into public.sales (frame_id, channel, price_eur, staff_user_id, status) select id, 'store', 169, $1, 'store' from public.frames", [ELENI.id])
    }
  }

  const shots = []
  const problems = []
  const browser = await chromium.launch()
  const only = process.argv.slice(4) // shots <dir> [state…]: just those
  for (const [name, state] of Object.entries(STATES)) {
    if (only.length && !only.includes(name)) continue
    const db = await startDb(54340)
    let api, apiDb, server, stripe, resend
    try {
      await fill(db.admin, state)
      apiDb = await db.connect()
      api = await startFakeSupabase(54321, apiDb, Object.fromEntries(state.staff.map((s) => [s.email, s])), { secretKey: KEYS.SUPABASE_SECRET_KEY })
      stripe = await startFakeStripe(12111, KEYS.STRIPE_SECRET_KEY)
      resend = await startFakeResend(12112, KEYS.RESEND_API_KEY)
      server = await startSite({ dist: state.build, port: 4799, env: KEYS })
      const BASE = server.url
      mkdirSync(path.join(dir, name), { recursive: true })
      let where = ''
      // A browser for one visitor: their basket on the device, Stripe.js stood in, and everything that goes wrong noted.
      const visitor = async (options = {}, basket = state.basket) => {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Nicosia', ...options })
        await ctx.addInitScript((b) => { try { if (location.pathname.startsWith('/b/')) localStorage.setItem('kyrillou-basket', b) } catch {} }, JSON.stringify(basket))
        await ctx.route('https://js.stripe.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: STRIPE_JS }))
        const p = await ctx.newPage()
        const note = (kind, text) => problems.push({ state: name, where, kind, text: String(text).slice(0, 300) })
        p.on('pageerror', (e) => note('page error', e.message))
        p.on('console', (m) => { if (m.type() === 'error') note('console error', m.text()) })
        p.on('requestfailed', (r) => { const e = r.failure()?.errorText ?? ''; if (!e.includes('ERR_ABORTED') && !/google\./.test(r.url())) note('request failed', `${e} ${r.url()}`) })
        p.on('response', (r) => { if (r.status() >= 400 && !/google\./.test(r.url())) note(`HTTP ${r.status()}`, r.url().replace(BASE, '')) })
        return { ctx, page: p }
      }
      const { ctx, page } = await visitor()
      // The page is opened at the width it is shot at; `clip` shoots that much of the full page.
      const open = async (url, width, height, p = page) => { where = `${url} at ${width}px`; await p.setViewportSize({ width, height }); await p.goto(BASE + url); await p.waitForLoadState('networkidle') }
      const ready = async (p = page) => { await p.getByRole('searchbox').waitFor(); await p.waitForLoadState('networkidle') } // the admin's list, in any state
      const shot = async (screen, clip, p = page) => {
        await p.waitForTimeout(250)
        const { width } = p.viewportSize()
        const png = await p.screenshot({ fullPage: Boolean(clip), clip: clip ? { x: 0, y: 0, width, height: Math.min(clip, await p.evaluate(() => document.documentElement.scrollHeight)) } : undefined })
        await sharp(png).webp({ quality: 82 }).toFile(path.join(dir, name, `${screen}.webp`))
        shots.push({ state: name, screen })
      }
      const signIn = async (p, who) => {
        await p.getByLabel('Email').fill(who.email)
        await p.getByLabel('Password').fill(who.password)
        await p.getByRole('button', { name: 'Sign in' }).click()
        await ready(p)
      }
      // An order as Stripe keeps it, for the order page to read: paid (or ended), delivered unless `ship` is false.
      let orders = 0
      const order = (lines, { status = 'complete', ship = true } = {}) => {
        const id = `cs_test_break${++orders}`
        stripe.sessions.set(id, {
          id, object: 'checkout.session', status, payment_status: status === 'complete' ? 'paid' : 'unpaid', currency: 'eur', customer_details: { email: 'maria@example.com' },
          amount_total: Math.round((lines.reduce((t, [, price, n]) => t + price * n, 0) + (ship ? 5 : 0)) * 100),
          line_items: lines.map(([n, price, quantity]) => ({ price_data: { product_data: { name: n }, unit_amount: String(Math.round(price * 100)) }, quantity: String(quantity) })),
          ...(ship ? { shipping_address_collection: { allowed_countries: ['CY'] }, shipping_cost: { amount_total: 500 } } : {}),
        })
        return id
      }

      if (!state.adminOnly) {
        await open('/b/en/shop/', 1280, 900); await shot('shop-desktop', 1700)
        await open('/b/ru/shop/', 320, 640); await shot('shop-phone', 2300)
        if (state.long) {
          await open(`/b/en/shop/${state.long}/`, 1280, 900); await shot('frame-desktop')
          await open(`/b/el/shop/${state.long}/`, 320, 640); await shot('frame-phone', 1500)
          await open(`/b/ru/shop/${state.bare}/`, 390, 700); await shot('frame-bare-phone', 1400)
        }
        await open('/b/en/basket/', 1280, 900); await shot('basket-desktop', 1700)
        await open('/b/ru/basket/', 320, 640); await shot('basket-phone', 2600)
        // Checkout opens Stripe's page for the demo basket, lists what ran out for the worst one, and has nothing to pay for when empty.
        await open('/b/en/checkout/?delivery=ship', 1280, 900); await shot('checkout-desktop', 1700)
        await open('/b/el/checkout/?delivery=pickup', 320, 640); await shot('checkout-phone', 2000)
        if (state.failed) {
          stripe.failNext = 10 // Stripe's library tries a failed request again by itself, so it has to keep failing
          await open('/b/ru/checkout/?delivery=ship', 320, 640); await shot('checkout-failed-phone', 1400)
          stripe.failNext = 0
        }
        if (state.order) {
          const paid = order(state.order)
          await open(`/b/ru/checkout/done/?session_id=${paid}`, 320, 640); await shot('order-paid-phone', 2000)
          await open(`/b/en/checkout/done/?session_id=${paid}`, 1280, 900); await shot('order-paid-desktop', 1700)
          await open(`/b/el/checkout/done/?session_id=${order(state.order, { ship: false })}`, 320, 640); await shot('order-pickup-phone', 2000)
          await open(`/b/ru/checkout/done/?session_id=${order(state.order, { status: 'expired' })}`, 320, 640); await shot('order-ended-phone')
          await open('/b/el/checkout/done/?session_id=cs_test_nosuchcheckout', 320, 640); await shot('order-unknown-phone')
        }
      }

      const who = state.staff[0]
      await open('/admin/', 390, 844)
      await signIn(page, who)
      await page.evaluate(() => localStorage.setItem('kyrillou-admin-lang', 'el'))
      await open('/admin/', 390, 844); await ready()
      await shot('admin-frames-phone-el', 2000)
      if (state.refund) {
        await open('/admin/', 320, 640); await ready()
        await page.getByRole('button', { name: 'Πωλήσεις' }).click()
        await page.waitForLoadState('networkidle')
        await page.getByRole('button', { name: 'Σήμανση επιστροφής' }).first().click()
        await shot('admin-refund-320-el')
      }
      await page.evaluate(() => localStorage.setItem('kyrillou-admin-lang', 'en'))
      await open('/admin/', 1280, 900); await ready()
      await shot('admin-frames-desktop')
      if (state.search) {
        await open('/admin/', 320, 640); await ready()
        await page.getByRole('searchbox', { name: 'Search frames' }).fill(state.search)
        await shot('admin-search-320', 1800)
        const item = page.getByRole('list', { name: 'Frames' }).getByRole('listitem').filter({ hasText: state.sell }).first()
        await item.getByRole('button', { name: 'Sold in store' }).click()
        await shot('admin-confirm-320')
        await page.getByRole('button', { name: 'Back' }).click()
      }
      for (const [w, h, clip, screen] of [[390, 844, 1800, 'admin-sales-phone'], [1280, 900, 0, 'admin-sales-desktop']]) {
        await open('/admin/', w, h); await ready()
        await page.getByRole('button', { name: 'Sales log' }).click()
        await page.waitForLoadState('networkidle')
        await shot(screen, clip)
      }
      await ctx.close()

      // The home page on a small phone, on a Saturday at 15:00 in Paphos: closed, opening on Monday. Still, as reduced motion asks.
      // Then a phone turned sideways (667 × 375): what the header and the bars at the bottom leave of the screen.
      if (state.home) {
        const { ctx: c, page: p } = await visitor({ reducedMotion: 'reduce' })
        await c.clock.setFixedTime(new Date('2026-12-19T13:00:00Z'))
        await open('/b/el/', 320, 640, p); await shot('home-first-el', 0, p)
        await open('/b/ru/', 320, 640, p); await shot('home-phone', 12000, p)
        await open('/b/ru/', 667, 375, p); await shot('home-landscape', 0, p)
        await open(`/b/ru/shop/${state.long}/`, 667, 375, p); await shot('frame-landscape', 0, p)
        await c.close()
      }
      // The header's basket count at three figures, on the narrowest phone.
      if (state.badge) {
        const { ctx: c, page: p } = await visitor({}, state.badge)
        await open('/b/ru/shop/', 320, 640, p); await shot('header-badge-320', 120, p)
        await c.close()
      }
      // A computer at 200% zoom: a 1280px window that lays the page out at 640px, every letter twice as big.
      if (state.zoom) {
        const { ctx: c, page: p } = await visitor({ viewport: { width: 640, height: 450 }, deviceScaleFactor: 2 })
        for (const [url, screen, clip] of [['/b/en/shop/', 'shop', 1400], [`/b/en/shop/${state.long}/`, 'frame', 1400], ['/b/en/basket/', 'basket', 1600],
          ['/b/en/checkout/?delivery=ship', 'checkout', 1200], [`/b/en/checkout/done/?session_id=${order(state.order)}`, 'order-paid', 1400]]) {
          await open(url, 640, 450, p); await shot(`${screen}-zoom200`, clip, p)
        }
        await open('/admin/', 640, 450, p); await signIn(p, state.staff[0])
        await shot('admin-frames-zoom200', 1400, p)
        await p.getByRole('button', { name: 'Sales log' }).click()
        await p.waitForLoadState('networkidle')
        await shot('admin-sales-zoom200', 1400, p)
        await c.close()
      }
    } finally {
      await apiDb?.end()
      api?.close()
      stripe?.close()
      resend?.close()
      await server?.stop() // the next state serves on the same port
      await db.stop()
    }
    console.log(`${name}: done`)
  }
  await browser.close()
  writeFileSync(path.join(dir, 'shots.json'), JSON.stringify(shots))
  writeFileSync(path.join(dir, 'problems.json'), JSON.stringify(problems, null, 1))
  console.log(`${shots.length} screenshots, ${problems.length} problems noted`)
}
rmSync(tmp, { recursive: true, force: true })
