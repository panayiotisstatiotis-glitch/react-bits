import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium, devices } = require('playwright')
import { SHOP } from '../../src/lib/shop.ts'

// The frame page's photos, on the build with sample photos (npm run build:fixture → out-fixture/): the shop's are not in yet.
const PORT = 4793
const BASE = `http://127.0.0.1:${PORT}`
const DESKTOP = { width: 1280, height: 800 }
const SIX = '/b/en/shop/versace-ve2287-1002-87/' // six sample photos
const ONE = '/b/en/shop/ray-ban-rb2140-901/' // one

let server, browser
before(async () => {
  assert.ok(existsSync('out-fixture'), 'run npm run build:fixture first')
  server = spawn('python3', ['-m', 'http.server', String(PORT), '-d', 'out-fixture', '-b', '127.0.0.1'], { stdio: 'ignore' })
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(`${BASE}/b/en/`); await r.arrayBuffer(); if (r.ok) break } catch {}
    await new Promise((r) => setTimeout(r, 100))
  }
  browser = await chromium.launch()
})
after(async () => {
  await browser?.close()
  server?.kill()
})

const until = async (read, want) => {
  let got
  for (let i = 0; i < 40; i++) { got = await read(); if (got === want) return; await new Promise((r) => setTimeout(r, 75)) }
  assert.equal(got, want)
}
const at = (list) => list.evaluate((l) => Math.round((l.scrollLeft / l.clientWidth) * 100) / 100)

test('Gallery: six photos, front first; arrows, keys and thumbnails step through them', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(BASE + SIX)
  const list = page.getByRole('list', { name: 'Photos: Versace VE2287' })
  const imgs = list.locator('img')
  const views = ['front view', 'three-quarter view', 'three-quarter view', 'side view', 'back view', 'folded']
  assert.deepEqual(await imgs.evaluateAll((all) => all.map((i) => i.alt)), views.map((v) => `Versace VE2287, ${v}`))
  await until(() => imgs.first().evaluate((i) => i.complete && i.naturalWidth > 0), true)
  assert.equal(await page.locator('main').getByText('Photo coming soon').count(), 0)

  const live = page.locator('main [aria-live="polite"]').filter({ hasText: /^Photo \d/ })
  const next = page.getByRole('button', { name: 'Next photo' })
  const prev = page.getByRole('button', { name: 'Previous photo' })
  const thumbs = page.getByRole('button', { name: /^Versace VE2287, / })
  assert.equal(await live.innerText(), 'Photo 1 of 6')
  assert.equal(await prev.getAttribute('aria-disabled'), 'true')
  assert.equal(await thumbs.count(), 6)

  await next.click()
  await until(() => live.innerText(), 'Photo 2 of 6')
  await until(() => at(list), 1)
  assert.equal(await thumbs.nth(1).getAttribute('aria-current'), 'true')
  assert.equal(await prev.getAttribute('aria-disabled'), 'false')

  // Keys jump straight there: no motion on keyboard actions.
  await list.focus()
  await page.keyboard.press('End')
  assert.equal(await at(list), 5)
  await until(() => live.innerText(), 'Photo 6 of 6')
  assert.equal(await next.getAttribute('aria-disabled'), 'true')
  await page.keyboard.press('Home')
  assert.equal(await at(list), 0)
  await page.keyboard.press('ArrowRight')
  assert.equal(await at(list), 1)

  await thumbs.nth(3).click()
  await until(() => live.innerText(), 'Photo 4 of 6')
  await page.close()
})

test('A key pressed the moment a photo arrives moves on from that photo, not the one before', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(BASE + SIX)
  const list = page.getByRole('list', { name: 'Photos: Versace VE2287' })
  await list.focus()
  await page.keyboard.press('End')
  await until(() => page.locator('main [aria-live="polite"]').filter({ hasText: /^Photo \d/ }).innerText(), 'Photo 6 of 6')
  // Home, then ArrowRight inside the scroll event that Home causes: before the page has redrawn.
  const got = await list.evaluate((l) => new Promise((done) => {
    l.addEventListener('scroll', () => {
      l.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      done(Math.round(l.scrollLeft / l.clientWidth))
    }, { once: true })
    l.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
  }))
  assert.equal(got, 1)
  await page.close()
})

test('Gallery on phones: a swipe changes the photo, no arrows cover it, and Call stays at hand', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 14'] })
  const page = await ctx.newPage()
  await page.goto(BASE + SIX)
  assert.equal(await page.getByRole('button', { name: 'Next photo' }).isVisible(), false)
  const list = page.getByRole('list', { name: 'Photos: Versace VE2287' })
  await list.evaluate((l) => l.scrollTo({ left: l.clientWidth * 2, behavior: 'instant' }))
  await until(() => page.locator('main [aria-live="polite"]').filter({ hasText: /^Photo \d/ }).innerText(), 'Photo 3 of 6')
  assert.equal(await page.locator(`main a[href="${SHOP.phoneHref}"]:visible`).count(), 1)
  await ctx.close()
  const small = await browser.newPage({ viewport: { width: 320, height: 640 } })
  for (const path of ['/b/ru/shop/versace-ve2287-1002-87/', '/b/el/shop/']) {
    await small.goto(BASE + path)
    assert.equal(await small.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, path)
  }
  await small.close()
})

test('One photo shows on its own; shop cards show the first photo; descriptions in Greek', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(BASE + ONE)
  assert.equal(await page.getByRole('list', { name: 'Photos: Ray-Ban RB2140' }).locator('img').count(), 1)
  assert.equal(await page.getByRole('button', { name: 'Next photo' }).count(), 0)
  assert.equal(await page.locator('main [aria-live]').filter({ hasText: /^Photo / }).count(), 0, 'no photo counter')

  await page.goto(BASE + '/b/en/shop/')
  for (const slug of ['versace-ve2287-1002-87', 'ray-ban-rb2140-901']) {
    const card = page.locator(`#frames a[href="/b/en/shop/${slug}/"]`)
    const img = card.locator('img')
    assert.equal(await img.getAttribute('alt'), '', 'the card text already names the frame')
    await card.scrollIntoViewIfNeeded()
    await until(() => img.evaluate((i) => i.complete && i.naturalWidth > 0), true)
    assert.equal((await card.innerText()).includes('Photo coming soon'), false, slug)
  }
  assert.ok((await page.locator('#frames a[href="/b/en/shop/gucci-gg1278s-001/"]').innerText()).includes('Photo coming soon'), 'frames without photos keep the placeholder')

  await page.goto(BASE + '/b/el/shop/versace-ve2287-1002-87/')
  assert.equal(await page.getByRole('list', { name: 'Φωτογραφίες: Versace VE2287' }).locator('img').first().getAttribute('alt'), 'Versace VE2287, μπροστινή όψη')
  await page.close()
})

test('Reduced motion: the next photo is simply there', async () => {
  const page = await browser.newPage({ viewport: DESKTOP, reducedMotion: 'reduce' })
  await page.goto(BASE + SIX)
  await page.getByRole('button', { name: 'Next photo' }).click()
  assert.equal(await at(page.getByRole('list', { name: 'Photos: Versace VE2287' })), 1)
  await page.close()
})

test('Gallery on phones: a swipe that reaches the last photo or thumbnail stays in its strip', async () => {
  const ctx = await browser.newContext({ ...devices['iPhone 14'] })
  const page = await ctx.newPage()
  await page.goto(BASE + SIX)
  const photos = page.getByRole('list', { name: 'Photos: Versace VE2287' })
  const thumbs = page.locator('main ul').filter({ has: page.locator('li > button') })
  await page.setViewportSize({ width: 320, height: 640 }) // six thumbnails overflow a small phone
  assert.ok(await thumbs.evaluate((e) => e.scrollWidth > e.clientWidth), 'the thumbnails swipe sideways')
  for (const [strip, name] of [[photos, 'photos'], [thumbs, 'thumbnails']])
    assert.equal(await strip.evaluate((e) => getComputedStyle(e).overscrollBehaviorX), 'contain', name)
  await ctx.close()
})
