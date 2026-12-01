import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const PORT = 4791
const BASE = `http://127.0.0.1:${PORT}`
import { SHOP } from '../../src/lib/shop.ts'
import { getDict } from '../../src/i18n/index.ts'
const GOOGLE = SHOP.googleDirections
const APPLE = SHOP.appleDirections
const ASK = { en: 'Ask about this frame in store', el: 'Ρωτήστε για αυτόν τον σκελετό στο κατάστημα' }
const FULL = ['09:00–13:00', '15:00–19:00']
// Monday first; null = closed
const WEEK = [FULL, FULL, ['09:00–13:00'], FULL, FULL, ['09:00–14:00'], null]

let server, browser
before(async () => {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '-d', 'out', '-b', '127.0.0.1'], { stdio: 'ignore' })
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`${BASE}/en/`)).ok) break } catch {}
    await new Promise((r) => setTimeout(r, 100))
  }
  browser = await chromium.launch()
})
after(async () => {
  await browser?.close()
  server?.kill()
})

for (const locale of ['en', 'el']) {
  test(`(a) raw HTML has phone, address, all hours rows [${locale}]`, async () => {
    const html = await (await fetch(`${BASE}/${locale}/`)).text()
    assert.ok(html.includes('+357 26 935333'))
    assert.ok(html.includes('Nikodimou Mylona 24–28'))
    const body = html.slice(html.indexOf('id="visit"'), html.indexOf('<footer'))
    const t = getDict(locale)
    const rows = [...body.matchAll(/<tr><th scope="row">([^<]*)<\/th><td>(.*?)<\/td><\/tr>/g)]
    assert.equal(rows.length, 7)
    rows.forEach(([, day, cell], i) => {
      assert.equal(day, t.days[i])
      const got = WEEK[i] ? [...cell.matchAll(/<span>([^<]*)<\/span>/g)].map((m) => m[1]) : cell
      assert.deepEqual(got, WEEK[i] ?? t.closed, day)
    })
    assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1)
  })

  test(`(b)(c)(d)(f) links and copy [${locale}]`, async () => {
    const page = await browser.newPage()
    await page.goto(`${BASE}/${locale}/`)
    assert.ok((await page.locator('a[href="tel:+35726935333"]').count()) > 0)
    assert.ok((await page.locator(`a[href="${GOOGLE}"]`).count()) > 0)
    assert.ok((await page.locator(`a[href="${APPLE}"]`).count()) > 0)
    // every directions link goes to google or apple
    const dirs = await page.locator('a[data-directions]').evaluateAll((as) => as.map((a) => a.href))
    assert.ok(dirs.length >= 6 && dirs.every((h) => h === GOOGLE || h === APPLE))
    const cards = page.locator('#collections article')
    assert.equal(await cards.count(), 6)
    for (let i = 0; i < 6; i++) {
      assert.equal(await cards.nth(i).getByRole('link', { name: ASK[locale] }).count(), 1)
    }
    const text = await page.locator('body').innerText()
    assert.ok(!text.includes('€'))
    const buttons = (await page.locator('a, button').allInnerTexts()).join('\n')
    assert.ok(!/\bbuy\b|αγορά/i.test(buttons))
    const r = page.locator('#reviews a[href*="reviews"]')
    assert.equal(await r.getAttribute('target'), '_blank')
    assert.match(await r.getAttribute('rel'), /noopener/)
    await page.close()
  })
}

test('(e) no horizontal overflow at 320px on /el/', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } })
  await page.goto(`${BASE}/el/`)
  assert.ok((await page.evaluate(() => document.scrollingElement.scrollWidth)) <= 320)
  await page.close()
})

test('open-now text replaces the server text on mount', async () => {
  const page = await browser.newPage()
  await page.goto(`${BASE}/en/`)
  await page.waitForFunction(() => /^(Open now|Closed)/.test(document.querySelector('[data-open-now]').textContent))
  await page.close()
})

test('(task5-a) desktop: canvas appears within 5s, no console errors', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  })
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`${BASE}/en/`)
  await page.waitForSelector('canvas', { timeout: 5000 })
  await page.waitForFunction(() => window.__journey.sections.top.active)
  const f0 = await page.evaluate(() => window.__journey.frame)
  await page.waitForTimeout(500)
  assert.ok((await page.evaluate(() => window.__journey.frame)) > f0, 'frames advance')
  assert.deepEqual(errors, [])
  await page.close()
})

test('(task5-b) reduced motion: no lenis, no canvas, every heading reachable', async () => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/en/`)
  await page.waitForFunction(() => window.__journey)
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('lenis')), false)
  assert.equal(await page.locator('canvas').count(), 0)
  await page.waitForTimeout(400)
  assert.ok(Number(await page.locator('#visit').evaluate((el) => getComputedStyle(el).opacity)) < 0.5, 'off-screen section dims')
  for (const h of await page.locator('main h1, main h2').all()) {
    await h.scrollIntoViewIfNeeded()
    await page.waitForTimeout(350)
    assert.ok(await h.isVisible())
    assert.ok(Number(await h.evaluate((el) => getComputedStyle(el.closest('section')).opacity)) >= 0.99)
  }
  await ctx.close()
})

test('(task5-b2) positive control: lenis class present when motion allowed', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(`${BASE}/en/`)
  await page.waitForSelector('html.lenis', { timeout: 5000 })
  await page.close()
})

test('(task5-c) no WebGL: no canvas, opening still shown, no errors, Visit present', async () => {
  const b = await chromium.launch({ args: ['--disable-webgl', '--disable-gpu'] })
  const page = await b.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`${BASE}/en/`)
  await page.waitForSelector('img[src*="opening.webp"]', { state: 'visible', timeout: 5000 })
  assert.equal(await page.locator('canvas').count(), 0)
  assert.equal(await page.locator('#visit').count(), 1)
  assert.deepEqual(errors, [])
  await b.close()
})

test('(task5-d) tier follows width, with cores stubbed to 8', async () => {
  for (const [width, tier] of [[1280, 'high'], [600, 'low']]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } })
    await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }))
    await page.goto(`${BASE}/en/`)
    await page.waitForSelector('canvas', { timeout: 5000 })
    assert.equal(await page.evaluate(() => window.__journey.tier), tier, `${width}px`)
    await page.close()
  }
})

test('(task5-e) webglcontextlost swaps the canvas for the still', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`${BASE}/en/`)
  await page.waitForSelector('canvas', { timeout: 5000 })
  await page.evaluate(() => document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await page.waitForSelector('img[src*="opening.webp"]', { state: 'visible', timeout: 5000 })
  assert.equal(await page.locator('canvas').count(), 0)
  assert.deepEqual(errors, [])
  await page.close()
})
