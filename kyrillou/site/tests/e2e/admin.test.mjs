import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startSite } from '../serve.mjs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium, devices } = require('playwright')
import { startDb } from '../db/pg.mjs'
import { startFakeSupabase } from './fake-supabase.mjs'
import FRAMES from '../../src/content/frames.json' with { type: 'json' }

// The staff admin panel (/admin) on the test build (npm run build:fixture → .next-fixture/, which points it at
// 127.0.0.1:54321): a stand-in for Supabase's web API there runs the real database functions on a test Postgres.
const PORT = 4795
const BASE = `http://127.0.0.1:${PORT}`
const ADMIN = `${BASE}/admin/`
const ELENI = { id: '00000000-0000-4000-8000-000000000001', email: 'eleni@example.com', password: 'counter-pass-1' }
const MARIA = { id: '00000000-0000-4000-8000-000000000003', email: 'maria@example.com', password: 'counter-pass-2' }
const OUTSIDER = { id: '00000000-0000-4000-8000-000000000002', email: 'someone@example.com', password: 'customer-pass-1' } // not on the staff list

let db, apiDb, api, site, browser
const one = async (sql, params) => (await db.admin.query(sql, params)).rows[0]
const frameId = async (model, code) => (await one('select id from public.frames where model = $1 and color_code = $2', [model, code])).id
const stock = async (model, code) => (await one('select stock from public.frames where model = $1 and color_code = $2', [model, code])).stock

before(async () => {
  db = await startDb(54330)
  await db.admin.query('insert into auth.users (id, email) values ($1, $2), ($3, $4), ($5, $6)',
    [ELENI.id, ELENI.email, MARIA.id, MARIA.email, OUTSIDER.id, OUTSIDER.email])
  await db.admin.query("insert into public.staff (user_id, name) values ($1, 'Eleni'), ($2, 'Maria')", [ELENI.id, MARIA.id])
  apiDb = await db.connect()
  api = await startFakeSupabase(54321, apiDb, Object.fromEntries([ELENI, MARIA, OUTSIDER].map((a) => [a.email, a])))
  site = await startSite({ dist: '.next-fixture', port: PORT })
  browser = await chromium.launch()
})
after(async () => {
  await browser?.close()
  await site?.stop()
  api?.close()
  await apiDb?.end() // before the database stops, or the dropped connection throws
  await db?.stop()
})

const phone = async () => (await browser.newContext({ ...devices['iPhone 14'] })).newPage()
async function signIn(page, who = ELENI) {
  await page.goto(ADMIN)
  await page.getByLabel('Email').fill(who.email)
  await page.getByLabel('Password').fill(who.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}
async function find(page, words) {
  await page.getByRole('searchbox', { name: 'Search frames' }).fill(words)
  return page.getByRole('list', { name: 'Frames' }).getByRole('listitem')
}
const done = async (page, text) => page.getByRole('status').filter({ hasText: text }).waitFor()

test('Admin: staff sign in with email and password, and stay signed in; a wrong password says so', async () => {
  const page = await phone()
  await page.goto(ADMIN)
  await page.getByLabel('Email').fill(ELENI.email)
  await page.getByLabel('Password').fill('not-the-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByText('Wrong email or password.').waitFor()
  await page.getByLabel('Password').fill(ELENI.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByText('60 frames').waitFor()
  assert.ok(await page.getByRole('banner').getByText('Eleni').isVisible())
  await page.reload()
  await page.getByText('60 frames').waitFor()
  await page.context().close()
})

test('Admin: search by brand, model or colour; each frame shows its photo or a placeholder, its price and its stock', async () => {
  const page = await phone()
  await signIn(page)
  const hay = (f) => [f.brand, f.model, f.model_name, f.color_code, f.color_description].join(' ').toLowerCase()
  for (const words of ['RB3025', 'gucci', 'gold green', 'Jimmy  Choo']) {
    const want = FRAMES.filter((f) => words.toLowerCase().split(/\s+/).every((w) => hay(f).includes(w))).length
    assert.ok(want > 1, words)
    const items = await find(page, words)
    await page.getByText(`${want} frames`).waitFor()
    assert.equal(await items.count(), want, words)
  }
  let items = await find(page, 'rb3025 001/58')
  await page.getByText('1 frame', { exact: true }).waitFor()
  const text = await items.first().innerText()
  for (const bit of ['Ray-Ban', 'RB3025', '001/58', 'Gold, polarized green lenses', '€249', 'In stock: 1']) assert.ok(text.includes(bit), bit)
  assert.equal(await items.first().locator('img').count(), 0, 'no photo yet: the placeholder')

  items = await find(page, 've2287 1002/87') // sample photos in the test build
  await page.getByText('1 frame', { exact: true }).waitFor()
  assert.match(await items.first().locator('img').getAttribute('src'), /^\/photos\/frames\/versace-ve2287-1002-87\//)
  assert.equal(await items.first().locator('del').innerText(), '€349')
  assert.ok((await items.first().innerText()).includes('€244'))

  await find(page, 'no such frame')
  await page.getByText('No frames match.').waitFor()
  await page.context().close()
})

test('Admin: Sold in store asks first, takes one from stock and logs the sale; Cancel sale puts it back', async () => {
  const page = await phone()
  await signIn(page)
  const item = (await find(page, 'rb3025 001/58')).first()
  await item.getByRole('button', { name: /^Sold in store/ }).click()
  const dialog = page.getByRole('dialog')
  const asked = await dialog.innerText()
  for (const bit of ['Sold in store?', 'Ray-Ban RB3025 001/58', '€249', 'Log the sale here before you take payment.']) assert.ok(asked.includes(bit), bit)
  await dialog.getByRole('button', { name: 'Sold in store' }).click()
  await done(page, 'Sold in store: Ray-Ban RB3025 001/58.')
  await item.getByText('In stock: 0').waitFor()
  await item.getByText('Sold out').waitFor()
  assert.equal(await item.getByRole('button', { name: /^Sold in store/ }).count(), 0)
  assert.equal(await stock('RB3025', '001/58'), 0)
  const sale = await one("select * from public.sales where frame_id = $1", [await frameId('RB3025', '001/58')])
  assert.deepEqual([sale.channel, sale.status, Number(sale.price_eur), sale.staff_user_id], ['store', 'store', 249, ELENI.id])

  await page.getByRole('button', { name: 'Sales log' }).click()
  const row = page.getByRole('list', { name: 'Sales' }).getByRole('listitem').filter({ hasText: '001/58' })
  for (const bit of ['Ray-Ban RB3025 001/58', '€249', 'Sold in store', 'Logged by Eleni']) await row.getByText(bit).first().waitFor()
  await row.getByRole('button', { name: /^Cancel sale/ }).click()
  assert.ok((await dialog.innerText()).includes('The frame goes back into stock.'))
  await dialog.getByRole('button', { name: 'Cancel sale' }).click()
  await done(page, 'Sale cancelled: Ray-Ban RB3025 001/58 is back in stock.')
  await row.getByText('Cancelled').waitFor()
  assert.equal(await row.getByRole('button', { name: /^Cancel sale/ }).count(), 0)
  assert.equal(await stock('RB3025', '001/58'), 1)
  assert.equal((await one('select status from public.sales where id = $1', [sale.id])).status, 'cancelled')

  await page.getByRole('button', { name: 'Frames' }).click()
  await (await find(page, 'rb3025 001/58')).first().getByText('In stock: 1').waitFor()
  await page.context().close()
})

test('Admin: the last frame, sold on another phone a moment earlier, says Sold out and changes nothing', async () => {
  const [a, b] = [await phone(), await phone()]
  await signIn(a, ELENI)
  await signIn(b, MARIA)
  const [onA, onB] = [(await find(a, 'rb3025 004/86')).first(), (await find(b, 'rb3025 004/86')).first()]
  await onA.getByText('In stock: 1').waitFor()
  await onB.getByText('In stock: 1').waitFor()
  await onA.getByRole('button', { name: /^Sold in store/ }).click()
  await a.getByRole('dialog').getByRole('button', { name: 'Sold in store' }).click()
  await done(a, 'Sold in store: Ray-Ban RB3025 004/86.')
  await onB.getByRole('button', { name: /^Sold in store/ }).click() // Maria's list still says 1
  await b.getByRole('dialog').getByRole('button', { name: 'Sold in store' }).click()
  await done(b, 'Sold out: Ray-Ban RB3025 004/86. Nothing was sold.')
  await onB.getByText('In stock: 0').waitFor()
  assert.equal(await stock('RB3025', '004/86'), 0)
  const { rows } = await db.admin.query('select staff_user_id from public.sales where frame_id = $1', [await frameId('RB3025', '004/86')])
  assert.deepEqual(rows.map((r) => r.staff_user_id), [ELENI.id])
  await a.context().close()
  await b.context().close()
})

test('Admin: Add stock asks how many, 1 to 100, and adds them', async () => {
  const page = await phone()
  await signIn(page)
  const item = (await find(page, 'rb3025 w3277')).first()
  await item.getByRole('button', { name: /^Add stock/ }).click()
  const dialog = page.getByRole('dialog')
  const howMany = dialog.getByLabel('How many?')
  assert.equal(await howMany.inputValue(), '1')
  await howMany.fill('101')
  await dialog.getByRole('button', { name: 'Add stock' }).click()
  assert.ok(await dialog.isVisible(), '101 is refused before anything is sent')
  assert.equal(await stock('RB3025', 'W3277'), 1)
  await howMany.fill('2')
  await dialog.getByRole('button', { name: 'Add stock' }).click()
  await done(page, 'Added 2: Ray-Ban RB3025 W3277. In stock: 3.')
  await item.getByText('In stock: 3').waitFor()
  assert.equal(await stock('RB3025', 'W3277'), 3)
  await page.context().close()
})

test('Admin: a frame held in an online checkout shows how many and the minutes left', async () => {
  const id = await frameId('VE2287', '1002/87')
  // What checkout will do in phase 3: hold one piece (stock down by one) with a pending sale, closed after 30 minutes.
  await db.admin.query("update public.frames set stock = stock - 1 where id = $1", [id])
  await db.admin.query("insert into public.sales (frame_id, channel, price_eur, status, created_at) values ($1, 'online', 244, 'pending', now() - interval '10 minutes')", [id])
  const page = await phone()
  await signIn(page)
  const item = (await find(page, 've2287 1002/87')).first()
  await item.getByText('Held online: 1, 20 min left').waitFor()
  await item.getByText('Sold out').waitFor()
  await page.context().close()
})

test('Admin: the sales log shows online and store sales, newest first, and filters them', async () => {
  await db.admin.query("insert into public.sales (frame_id, channel, price_eur, status, created_at) values ($1, 'online', 199, 'paid', now() + interval '1 minute')", [await frameId('RB3025', 'L2823')])
  const page = await phone()
  await signIn(page)
  await page.getByRole('button', { name: 'Sales log' }).click()
  const rows = page.getByRole('list', { name: 'Sales' }).getByRole('listitem')
  await rows.first().getByText('Paid online').waitFor()
  assert.ok((await rows.first().innerText()).includes('Ray-Ban RB3025 L2823'), 'the newest first')
  const texts = async () => rows.allInnerTexts()
  assert.ok((await texts()).some((t) => t.includes('Sold in store')))
  await page.getByRole('button', { name: 'Online' }).click()
  await page.waitForFunction(() => ![...document.querySelectorAll('ul[aria-label="Sales"] li')].some((l) => l.textContent.includes('Logged by')))
  assert.ok((await texts()).every((t) => !t.includes('Sold in store') && !t.includes('Cancelled')))
  assert.ok((await texts()).some((t) => t.includes('Awaiting payment')), 'the held checkout')
  await page.getByRole('button', { name: 'Store' }).click()
  await page.waitForFunction(() => [...document.querySelectorAll('ul[aria-label="Sales"] li')].every((l) => l.textContent.includes('Logged by')))
  assert.ok((await texts()).every((t) => !t.includes('online')))
  await page.context().close()
})

test('Admin: presses, the dialog and the message ease in on the properties they change', async () => {
  const page = await phone()
  await signIn(page)
  const props = (l) => l.evaluate((e) => getComputedStyle(e).transitionProperty)
  const item = (await find(page, 'rb3025 004/51')).first()
  assert.match(await props(item.getByRole('button', { name: /^Sold in store/ })), /\bscale\b/)
  await item.getByRole('button', { name: /^Add stock/ }).click()
  assert.match(await props(page.getByRole('dialog')), /\bscale\b/)
  await page.getByRole('dialog').getByRole('button', { name: 'Add stock' }).click()
  await done(page, 'Added 1: Ray-Ban RB3025 004/51. In stock: 2.')
  assert.match(await props(page.getByRole('status').locator('p')), /\btranslate\b/)
  await page.context().close()
})

test('Admin: an account that is not on the staff list sees no frames and no sales', async () => {
  const page = await phone()
  await signIn(page, OUTSIDER)
  await page.getByText("This account isn't on the staff list.").waitFor()
  assert.equal(await page.getByRole('searchbox').count(), 0)
  assert.equal(await page.getByRole('button', { name: 'Sales log' }).count(), 0)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.getByLabel('Email').waitFor()
  await page.context().close()
})

test('Admin: Greek or English, remembered on this phone', async () => {
  const page = await phone()
  await signIn(page)
  await page.getByText('60 frames').waitFor()
  await page.getByRole('button', { name: 'ΕΛ' }).click()
  await page.getByText('60 σκελετοί').waitFor()
  assert.equal(await page.locator('html').getAttribute('lang'), 'el')
  for (const word of ['Πωλήσεις', 'Αποσύνδεση']) assert.ok(await page.getByRole('button', { name: word }).isVisible(), word)
  await page.reload()
  await page.getByText('60 σκελετοί').waitFor()
  await page.getByRole('button', { name: 'EN' }).click()
  await page.getByText('60 frames').waitFor()
  await page.context().close()
})

test('Admin: fits a 320px phone and a desktop, and is kept out of search engines', async () => {
  for (const viewport of [{ width: 320, height: 640 }, { width: 1280, height: 800 }]) {
    const page = await (await browser.newContext({ viewport, hasTouch: viewport.width < 400 })).newPage()
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    await page.goto(ADMIN)
    assert.match(await page.locator('meta[name="robots"]').getAttribute('content'), /noindex/)
    await page.getByLabel('Email').waitFor()
    assert.equal(await wide(), 0, `sign-in at ${viewport.width}`)
    await signIn(page)
    await page.getByText('60 frames').waitFor()
    await page.getByRole('button', { name: 'ΕΛ' }).click() // the longer labels
    await page.getByText('60 σκελετοί').waitFor()
    assert.equal(await wide(), 0, `frames at ${viewport.width}`)
    await page.getByRole('button', { name: 'Πωλήσεις' }).click()
    await page.getByRole('list', { name: 'Πωλήσεις' }).getByRole('listitem').first().waitFor()
    assert.equal(await wide(), 0, `sales log at ${viewport.width}`)
    await page.context().close()
  }
})

test('Shop: stock is read live; a frame sold at the counter, or taken off the shop, says Sold out, and the basket marks it', async () => {
  const A = { slug: 'gucci-gg1278s-001', model: 'GG1278S', code: '001' } // €410
  const B = { slug: 'gucci-gg2153s-001', model: 'GG2153S', code: '001' } // €370
  const C = { slug: 'gucci-gg1802s-005', model: 'GG1802S', code: '005' }
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const soldOut = () => page.getByRole('main').getByText('Sold out', { exact: true }).filter({ visible: true })
  try {
    for (const f of [A, B]) {
      await page.goto(`${BASE}/b/en/shop/${f.slug}/`)
      await page.getByRole('button', { name: 'Add to basket' }).click()
      // Only one in stock: once it is in the basket, the button leads there instead.
      assert.equal(await page.getByRole('main').getByRole('link', { name: 'In your basket', exact: true }).filter({ visible: true }).getAttribute('href'), '/b/en/basket/')
    }
    assert.equal(await page.locator('header a[href="/b/en/basket/"]').getAttribute('aria-label'), 'Basket: 2')

    await db.admin.query('update public.frames set stock = 0 where model = $1 and color_code = $2', [A.model, A.code]) // sold at the counter
    await db.admin.query('update public.frames set active = false where model = $1 and color_code = $2', [C.model, C.code]) // taken off the shop
    for (const f of [A, C]) {
      await page.goto(`${BASE}/b/en/shop/${f.slug}/`)
      await soldOut().first().waitFor()
      assert.equal(await page.getByRole('button', { name: 'Add to basket' }).count(), 0, `${f.model}: no Add to basket`)
    }
    await page.goto(`${BASE}/b/en/shop/`)
    const card = (f) => page.locator(`#frames a[href="/b/en/shop/${f.slug}/"]`)
    await card(A).getByText('Sold out').waitFor()
    assert.equal(await card(B).getByText('Sold out').count(), 0)

    await page.goto(`${BASE}/b/en/basket/`)
    const line = (f) => page.getByRole('listitem').filter({ hasText: f.model })
    await line(A).getByText('Sold out').waitFor()
    assert.equal(await line(B).getByText('Sold out').count(), 0)
    const total = await page.locator('#total').innerText()
    assert.ok(total.includes('€370') && !total.includes('€780'), `only what can still be bought counts (${total})`)
  } finally {
    await db.admin.query('update public.frames set stock = 1, active = true where model = $1 and color_code = $2', [A.model, A.code])
    await db.admin.query('update public.frames set active = true where model = $1 and color_code = $2', [C.model, C.code])
    await page.close()
  }
})

test('Admin: on a computer the sales log is one list, newest first; it says when it shows only the newest 500, and older sales show their year', async () => {
  const id = await frameId('RB2180', '710/73')
  await db.admin.query("insert into public.sales (frame_id, channel, price_eur, status, created_at) select $1, 'online', 189, 'paid', now() - interval '2 years' - g * interval '1 hour' from generate_series(1, 500) g", [id])
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  try {
    await signIn(page)
    await page.getByRole('button', { name: 'Sales log' }).click()
    await page.getByText('Showing the newest 500.').waitFor()
    const rows = page.getByRole('list', { name: 'Sales' }).getByRole('listitem')
    const [a, b] = [await rows.nth(0).boundingBox(), await rows.nth(1).boundingBox()]
    assert.ok(Math.abs(a.x - b.x) < 1 && b.y > a.y, 'one column, so newest first reads straight down')
    const year = new Date().getFullYear()
    assert.ok(!(await rows.first().innerText()).includes(String(year)), "this year's sales: day and month only")
    assert.ok((await rows.last().innerText()).includes(String(year - 2)), 'a sale from two years ago shows its year')
  } finally {
    await db.admin.query("delete from public.sales where created_at < now() - interval '1 year'")
    await page.close()
  }
})

test('Admin: with no frames in the database it says so, rather than "No frames match."', async () => {
  const page = await phone()
  await page.route('**/rest/v1/rpc/admin_frames*', (r) => r.fulfill({ json: [] }))
  await signIn(page)
  await page.getByText('No frames in the shop yet.').waitFor()
  assert.equal(await page.getByText('No frames match.').count(), 0)
  await page.context().close()
})

test('Admin: a hold still open after its 30 minutes says the time is up', async () => {
  const id = await frameId('RB3929', '001/71')
  await db.admin.query("insert into public.sales (frame_id, channel, price_eur, status, created_at) values ($1, 'online', 239, 'pending', now() - interval '45 minutes')", [id])
  const page = await phone()
  try {
    await signIn(page)
    await (await find(page, 'rb3929 001/71')).first().getByText('Held online: 1, time is up').waitFor()
  } finally {
    await db.admin.query("delete from public.sales where frame_id = $1 and status = 'pending'", [id])
    await page.context().close()
  }
})

test('Shop: a basket asking for more than the shop has is lowered to what is left, and says so', async () => {
  const A = { slug: 'gucci-gg1278s-001', model: 'GG1278S', code: '001' } // €410
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  try {
    await db.admin.query('update public.frames set stock = 2 where model = $1 and color_code = $2', [A.model, A.code])
    await page.goto(`${BASE}/b/en/`)
    await page.evaluate((s) => localStorage.setItem('kyrillou-basket', JSON.stringify({ [s]: 5 })), A.slug)
    await page.goto(`${BASE}/b/en/basket/`)
    const line = page.getByRole('listitem').filter({ hasText: A.model })
    await line.getByText('Only 2 left').waitFor()
    assert.equal(await line.locator('output').innerText(), '2')
    assert.ok((await page.locator('#total').innerText()).includes('€820'))
    await page.waitForFunction((s) => localStorage.getItem('kyrillou-basket') === JSON.stringify({ [s]: 2 }), A.slug)
    assert.equal(await page.locator('header a[href="/b/en/basket/"]').getAttribute('aria-label'), 'Basket: 2', 'so the header counts 2 too')
  } finally {
    await db.admin.query('update public.frames set stock = 1 where model = $1 and color_code = $2', [A.model, A.code])
    await page.close()
  }
})

test('Admin on a phone: Search puts the keyboard away, and the list behind a confirmation stays put', async () => {
  const page = await phone()
  await signIn(page)
  await page.getByText('60 frames').waitFor()
  const box = page.getByRole('searchbox', { name: 'Search frames' })
  await box.fill('RB3025')
  await box.press('Enter')
  assert.equal(await box.evaluate((b) => b === document.activeElement), false, 'Search closes the keyboard, so the results show')
  await box.fill('')
  const wheel = async () => {
    const y = await page.evaluate(() => scrollY)
    await page.mouse.move(8, 300) // beside the confirmation, over the dimmed list
    await page.mouse.wheel(0, 600)
    await page.waitForTimeout(300)
    return (await page.evaluate(() => scrollY)) !== y
  }
  await page.evaluate(() => scrollTo({ top: 400, behavior: 'instant' }))
  await page.getByRole('button', { name: 'Sold in store' }).nth(3).click()
  await page.locator('dialog[open]').waitFor()
  assert.equal(await page.evaluate(() => scrollY), 400, 'opening it does not jump the list')
  assert.equal(await wheel(), false, 'the list behind the confirmation does not move')
  await page.getByRole('button', { name: 'Back' }).click()
  await page.waitForFunction(() => !document.querySelector('dialog[open]'))
  assert.equal(await wheel(), true, 'once it closes, the list scrolls again')
  await page.context().close()
})

test('Admin: a paid online sale can be marked refunded, once it is refunded in Stripe; the stock stays as it is', async () => {
  const id = await frameId('VE2308D', '1523/87')
  await db.admin.query('update public.frames set stock = 0 where id = $1', [id])
  const sale = (await one("insert into public.sales (frame_id, channel, price_eur, status, created_at) values ($1, 'online', 279, 'paid', now() + interval '2 minutes') returning id", [id])).id
  const page = await phone()
  await signIn(page)
  await page.getByRole('button', { name: 'Sales log' }).click()
  const row = page.getByRole('list', { name: 'Sales' }).getByRole('listitem').filter({ hasText: 'VE2308D 1523/87' })
  await row.getByText('Paid online').waitFor()
  await row.getByRole('button', { name: /^Mark refunded/ }).click()
  const dialog = page.getByRole('dialog')
  const asked = await dialog.innerText()
  for (const bit of ['Mark this sale refunded?', 'Versace VE2308D 1523/87', '€279', 'Refund the payment in Stripe first.']) assert.ok(asked.includes(bit), bit)
  await dialog.getByRole('button', { name: 'Mark refunded' }).click()
  await done(page, 'Marked refunded: Versace VE2308D 1523/87.')
  await row.getByText('Refunded').waitFor()
  assert.equal(await row.getByRole('button', { name: /^Mark refunded/ }).count(), 0)
  assert.equal((await one('select status from public.sales where id = $1', [sale])).status, 'refunded')
  assert.equal(await stock('VE2308D', '1523/87'), 0, 'if the frame comes back, Add stock')
  await page.context().close()
})

test('Admin: a sale paid after its hold ran out, with no frame left, says so in the sales log', async () => {
  const id = await frameId('JC4017', '3023/71')
  await one("insert into public.sales (frame_id, channel, price_eur, status, oversold, created_at) values ($1, 'online', 339, 'paid', true, now() + interval '3 minutes')", [id])
  const page = await phone()
  await signIn(page)
  await page.getByRole('button', { name: 'Sales log' }).click()
  const row = page.getByRole('list', { name: 'Sales' }).getByRole('listitem').filter({ hasText: 'JC4017 3023/71' })
  await row.getByText('Paid online').waitFor()
  await row.getByText('Paid, but none was left: refund it or find one.').waitFor({ timeout: 5000 })
  await page.context().close()
})
