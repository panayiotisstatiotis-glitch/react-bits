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
const DESKTOP = { width: 1280, height: 800 }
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
  test(`raw HTML has phone, address, all hours rows [${locale}]`, async () => {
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

  test(`links and copy [${locale}]`, async () => {
    const page = await browser.newPage()
    await page.goto(`${BASE}/${locale}/`)
    assert.ok((await page.locator('a[href="tel:+35726935333"]').count()) > 0)
    assert.ok((await page.locator(`a[href="${GOOGLE}"]`).count()) > 0)
    assert.ok((await page.locator(`a[href="${APPLE}"]`).count()) > 0)
    const dirs = await page.locator('a[data-directions]').evaluateAll((as) => as.map((a) => a.href))
    assert.ok(dirs.length >= 2 && dirs.every((h) => h === GOOGLE || h === APPLE))
    const text = await page.locator('body').innerText()
    assert.ok(!text.includes('€'))
    assert.ok(!/TODO|VERIFY/.test(text), 'no placeholder text on the page')
    const buttons = (await page.locator('a, button').allInnerTexts()).join('\n')
    assert.ok(!/\bbuy\b|αγορά/i.test(buttons))
    const r = page.locator('#reviews a[href*="reviews"]')
    assert.equal(await r.getAttribute('target'), '_blank')
    assert.match(await r.getAttribute('rel'), /noopener/)
    await page.close()
  })
}

// Every visible match is at least 44px tall (the padded box itself; a negative margin only cancels the layout cost).
async function assertHitAreas(page, selectors) {
  for (const sel of selectors) {
    let seen = 0
    for (const el of await page.locator(sel).all()) {
      if (!(await el.isVisible())) continue
      seen++
      const h = await el.evaluate((e) => e.getBoundingClientRect().height)
      assert.ok(h >= 43.5, `${sel} hit height ${h}`)
    }
    assert.ok(seen > 0, `no visible ${sel}`)
  }
}

test('no horizontal overflow at 320px on /el/; header controls have a 44px hit area', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } })
  await page.goto(`${BASE}/el/`)
  assert.ok((await page.evaluate(() => document.scrollingElement.scrollWidth)) <= 320)
  await assertHitAreas(page, ['.call', '.menu-btn', '.btn'])
  await page.close()
})

test('open-now text replaces the server text on mount', async () => {
  const page = await browser.newPage()
  await page.goto(`${BASE}/en/`)
  await page.waitForFunction(() => /^(Open now|Closed)/.test(document.querySelector('[data-open-now]').textContent))
  await page.close()
})

test('no canvas, no console errors, no failed same-origin requests; the map embed is lazy and titled', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  const errors = [], failed = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && !m.location().url?.includes('google') && errors.push(m.text()))
  page.on('response', (r) => r.url().startsWith(BASE) && r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`))
  await page.goto(`${BASE}/en/`)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForTimeout(500)
  assert.equal(await page.locator('canvas').count(), 0)
  const map = page.locator('#visit iframe')
  assert.equal(await map.getAttribute('loading'), 'lazy')
  assert.ok((await map.getAttribute('title')).length > 10)
  assert.match(await map.getAttribute('src'), /^https:\/\/maps\.google\.com\/maps\?.*output=embed/)
  assert.deepEqual(errors, [])
  assert.deepEqual(failed, [])
  await page.close()
})

test('/el/: Latin names carry lang="en"; reviews and footer have headings; links and buttons have a 44px hit area', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(`${BASE}/el/`)
  assert.equal(await page.locator('#brands li[lang="en"]').count(), 13)
  assert.equal(await page.locator('footer a[href*="instagram"][lang="en"]').count(), 1)
  assert.equal(await page.locator('#reviews h2').count(), 1)
  assert.equal(await page.locator('footer h2').count(), 1)
  await assertHitAreas(page, ['footer a', '.btn', '.call', '.nav a', '.site-header .lang a'])
  await page.close()
})
