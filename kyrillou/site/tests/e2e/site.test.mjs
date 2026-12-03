import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

// Headless WebGL needs software GL.
const GL_ARGS = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist']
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
  browser = await chromium.launch({ args: GL_ARGS })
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

test('(task5-a) desktop: canvas becomes visible, no console errors', async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  })
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`${BASE}/en/`)
  await page.waitForSelector('canvas', { state: 'visible', timeout: 30000 })
  await page.waitForFunction(() => window.__journey.sections.top.active)
  const f0 = await page.evaluate(() => window.__journey.frame)
  await page.waitForTimeout(500)
  assert.ok((await page.evaluate(() => window.__journey.frame)) > f0, 'frames advance')
  assert.deepEqual(errors, [])
  await page.close()
})

test('(task5-b) reduced motion: no lenis, no journey canvas (only the 360° viewer may have one), every heading reachable', async () => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/en/`)
  await page.waitForFunction(() => window.__journey)
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('lenis')), false)
  assert.equal(await page.locator('canvas:not(#view-360 canvas)').count(), 0)
  await page.waitForTimeout(400)
  assert.ok(Number(await page.locator('#visit').evaluate((el) => getComputedStyle(el).opacity)) < 0.5, 'off-screen section dims')
  for (const h of await page.locator('main h1, main h2').all()) {
    await h.scrollIntoViewIfNeeded()
    await page.waitForTimeout(350)
    assert.ok(await h.isVisible())
    assert.ok(Number(await h.evaluate((el) => getComputedStyle(el.closest('section')).opacity)) >= 0.99)
  }
  assert.equal(await page.locator('canvas:not(#view-360 canvas)').count(), 0, 'no journey canvas after scrolling through')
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
    await page.waitForSelector('canvas', { state: 'visible', timeout: 30000 })
    assert.equal(await page.evaluate(() => window.__journey.tier), tier, `${width}px`)
    await page.close()
  }
})

test('(task5-e) webglcontextlost swaps the canvas for the still', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`${BASE}/en/`)
  await page.waitForSelector('canvas', { state: 'visible', timeout: 30000 })
  await page.evaluate(() => document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await page.waitForSelector('img[src*="opening.webp"]', { state: 'visible', timeout: 5000 })
  assert.equal(await page.locator('canvas').count(), 0)
  assert.deepEqual(errors, [])
  await page.close()
})


for (const [label, viewport] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
  test(`(task6-a) opening renders at top progress 0, 0.5, 0.9 [${label}]`, async () => {
    const b = await chromium.launch({ args: GL_ARGS })
    try {
    const page = await b.newPage({ viewport })
    const errors = []
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto(`${BASE}/en/`)
    await page.waitForSelector('canvas', { state: 'visible', timeout: 30000 })
    await page.waitForSelector('html.has-journey', { state: 'attached', timeout: 20000 })
    for (const p of [0, 0.5, 0.9]) {
      await page.evaluate((p) => {
        const el = document.getElementById('top')
        scrollTo(0, p * (el.offsetHeight - innerHeight))
      }, p)
      await page.waitForFunction((p) => Math.abs(window.__journey.sections.top.progress - p) < 0.01, p)
      await page.waitForTimeout(2500) // fog clear (1.6s) and autofocus settle
      await page.screenshot({ path: `/tmp/shot/task6-${label}-${p}.png` })
      // Scene only: hide HTML and grain, then require visible tonal range in the centre 200x200.
      await page.addStyleTag({ content: 'main,footer,.grain{visibility:hidden!important}' })
      const buf = await page.screenshot({ clip: { x: viewport.width / 2 - 100, y: viewport.height / 2 - 100, width: 200, height: 200 } })
      const std = await page.evaluate(async (b64) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + b64
        await img.decode()
        const c = document.createElement('canvas')
        c.width = c.height = 200
        const g = c.getContext('2d')
        g.drawImage(img, 0, 0)
        const d = g.getImageData(0, 0, 200, 200).data
        let n = 0, s = 0, s2 = 0
        for (let i = 0; i < d.length; i += 4) { const l = d[i] + d[i + 1] + d[i + 2]; n++; s += l; s2 += l * l }
        return Math.sqrt(s2 / n - (s / n) ** 2)
      }, buf.toString('base64'))
      await page.evaluate(() => document.querySelector('style:last-of-type')?.remove())
      assert.ok(std > 1, `centre not uniform at ${p} (std ${std.toFixed(2)})`)
    }
    assert.deepEqual(errors, [])
    } finally { await b.close() }
  })
}

test('(task6-b) has-journey is set while the journey runs, absent for reduced motion and without WebGL', async () => {
  const b = await chromium.launch({ args: GL_ARGS })
  const nogl = await chromium.launch({ args: ['--disable-webgl', '--disable-gpu'] })
  try {
  const on = await b.newPage({ viewport: { width: 1280, height: 800 } })
  await on.goto(`${BASE}/en/`)
  await on.waitForSelector('html.has-journey', { state: 'attached', timeout: 20000 })
  assert.ok((await on.locator('#top').evaluate((el) => el.offsetHeight)) >= 3 * 800)
  await on.close()
  const ctx = await b.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } })
  const red = await ctx.newPage()
  await red.goto(`${BASE}/en/`)
  await red.waitForFunction(() => window.__journey)
  await red.waitForTimeout(800)
  assert.equal(await red.evaluate(() => document.documentElement.classList.contains('has-journey')), false)
  assert.ok((await red.locator('#top').evaluate((el) => el.offsetHeight)) < 2 * 800, 'natural height')
  assert.notEqual(await red.locator('#top').evaluate((el) => getComputedStyle(el, '::before').backgroundImage), 'none', 'still behind #top')
  await ctx.close()
  const p = await nogl.newPage({ viewport: { width: 1280, height: 800 } })
  await p.goto(`${BASE}/en/`)
  await p.waitForSelector('img[src*="opening.webp"]', { state: 'visible', timeout: 5000 })
  assert.equal(await p.evaluate(() => document.documentElement.classList.contains('has-journey')), false)
  } finally { await nogl.close(); await b.close() }
})

// Task 8 ----------------------------------------------------------------------------------------

const DESKTOP = { width: 1280, height: 800 }
const errorsOf = (page) => {
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  return errors
}
/** Scrolls the collections journey to progress p (0..1) and waits for the engine to read it. */
async function toCollections(page, p) {
  await page.evaluate((p) => {
    const el = document.getElementById('collections')
    scrollTo(0, el.getBoundingClientRect().top + scrollY + p * (el.offsetHeight - innerHeight))
  }, p)
  await page.waitForFunction((p) => Math.abs(window.__journey.sections.collections.progress - p) < 0.002, p, { timeout: 20000 })
}
const opacities = (page, sel) => page.locator(sel).evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)))

test('(task8-a) 360° viewer: a 200px drag turns it 2 rad, ArrowRight 15°, a flick coasts, colourways toggle', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  const errors = errorsOf(page)
  await page.goto(`${BASE}/en/`)
  await page.waitForSelector('html.has-journey', { state: 'attached', timeout: 20000 })
  await page.evaluate(() => scrollTo(0, document.getElementById('view-360').getBoundingClientRect().top + scrollY))
  const stage = page.locator('#view-360 .stage')
  await page.waitForSelector('#view-360 .stage[data-angle]', { state: 'visible', timeout: 30000 })
  const angle = async () => Number(await stage.getAttribute('data-angle'))
  const box = await stage.boundingBox()
  const y = box.y + box.height / 2
  const a0 = await angle()
  await page.mouse.move(box.x + box.width / 2 - 100, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 100, y, { steps: 10 })
  await page.waitForTimeout(150) // held still: the last 100 ms carry no speed
  const a1 = await angle()
  await page.mouse.up()
  assert.ok(Math.abs(a1 - a0 - 2) < 0.05, `drag of 200px turned ${a1 - a0} rad`)
  await page.waitForTimeout(400)
  assert.ok(Math.abs((await angle()) - a1) < 1e-3, 'no coast after holding still')

  await stage.focus()
  await page.keyboard.press('ArrowRight')
  const a2 = await angle()
  assert.ok(Math.abs(a2 - a1 - 0.2618) < 0.01, `ArrowRight turned ${a2 - a1} rad`)

  // A flick (released while moving) keeps turning after the pointer is up. Sent through CDP with
  // explicit 16 ms timestamps: software GL stalls the main thread, so real-time moves would arrive too far apart to be a flick.
  const cdp = await page.context().newCDPSession(page)
  const t0 = Date.now() / 1000
  const x0 = box.x + box.width / 2
  const send = (type, x, t) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, timestamp: t0 + t })
  await send('mousePressed', x0, 0)
  for (let i = 1; i <= 6; i++) await send('mouseMoved', x0 + i * 10, i * 0.016)
  await send('mouseReleased', x0 + 60, 6 * 0.016)
  const a3 = await angle()
  await page.waitForFunction((a) => Number(document.querySelector('#view-360 .stage').dataset.angle) > a + 0.05, a3, { timeout: 10000 })

  const buttons = page.locator('#view-360 .swatch-buttons button')
  await buttons.nth(1).click()
  assert.equal(await buttons.nth(1).getAttribute('aria-pressed'), 'true')
  assert.equal(await buttons.nth(0).getAttribute('aria-pressed'), 'false')
  assert.deepEqual(errors, [])
  await page.close()
})

test('(task8-b) collections portraits in the raw HTML: AVIF + WebP, sized, lazy except the first; shown without JS', async () => {
  const html = await (await fetch(`${BASE}/en/`)).text()
  const body = html.slice(html.indexOf('id="collections"'), html.indexOf('id="view-360"'))
  const pics = [...body.matchAll(/<picture>(.*?)<\/picture>/g)].map((m) => m[1])
  assert.equal(pics.length, 6)
  pics.forEach((p, i) => {
    assert.match(p, /<source type="image\/avif" srcSet="[^"]*-480\.avif 480w, [^"]*-960\.avif 960w, [^"]*-1600\.avif 1600w"/i)
    const img = p.match(/<img [^>]*>/)[0]
    for (const attr of [/srcSet="[^"]*-480\.webp 480w[^"]*1600w"/i, /sizes="[^"]+"/, /width="960"/, /height="1200"/, /alt="[^"]+"/]) assert.match(img, attr, `${i}: ${attr}`)
    assert.equal(/loading="lazy"/.test(img), i > 0, `${i} lazy`)
  })
  const b = await chromium.launch()
  try {
    const page = await (await b.newContext({ javaScriptEnabled: false, viewport: DESKTOP })).newPage()
    await page.goto(`${BASE}/en/`)
    const img = page.locator('#collections article img').nth(3)
    await img.scrollIntoViewIfNeeded()
    await page.waitForFunction(() => document.querySelectorAll('#collections article img')[3].naturalWidth > 0)
    assert.ok(await img.isVisible())
  } finally { await b.close() }
})

test('(task8-c) collections: the pinned stage shows one frame at a time, macro → full frame + info → portrait; loads only the frames around it', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  const errors = errorsOf(page)
  const glbs = []
  page.on('request', (r) => r.url().endsWith('.glb') && glbs.push(r.url().split('/').pop()))
  await page.goto(`${BASE}/en/`)
  await page.waitForSelector('html.has-journey', { state: 'attached', timeout: 20000 })
  const frameAt = async (j, f) => toCollections(page, (j + f) / 6)
  // macro: no info yet, the stage is not covered
  await frameAt(0, 0.2)
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('#collections .veil')).opacity) < 0.01, null, { timeout: 30000 })
  assert.deepEqual(await opacities(page, '#collections .info'), [0, 0, 0, 0, 0, 0])
  // full frame: the current info panel only
  await frameAt(0, 0.58)
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('#collections .info')).opacity) > 0.99, null, { timeout: 30000 })
  assert.deepEqual((await opacities(page, '#collections .info')).slice(1), [0, 0, 0, 0, 0])
  // portrait handoff: the portrait is in focus in the same container
  await frameAt(0, 0.88)
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('#collections .media')).opacity) > 0.99, null, { timeout: 30000 })
  // a frame in the second collection: its label and info take over
  await frameAt(2, 0.58)
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelectorAll('#collections .info')[2]).opacity) > 0.99, null, { timeout: 30000 })
  assert.deepEqual((await opacities(page, '#collections .group-name')).map(Math.round), [0, 1, 0])
  assert.ok(!glbs.some((u) => /^(round|flex)/.test(u)), `loaded ${glbs.join(', ')}`)
  assert.ok(glbs.some((u) => u.startsWith('cat-eye')) && glbs.some((u) => u.startsWith('aviator')), `loaded ${glbs.join(', ')}`) // either tier
  assert.deepEqual(errors, [])
  await page.close()
})

test('(task8-d) ambient video plays only while visible on the high tier; poster only on the low tier and with reduced motion', async () => {
  // The video does not need WebGL. Without it the tier stays what width and cores say (software GL
  // would make PerformanceMonitor demote it mid-test, which correctly shows the poster instead).
  const nogl = await chromium.launch({ args: ['--disable-webgl', '--disable-gpu'] })
  const video = '#optometrist video'
  try {
    const play = await nogl.newPage({ viewport: DESKTOP })
    await play.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }))
    await play.goto(`${BASE}/en/`)
    await play.waitForFunction(() => window.__journey?.tier === 'high')
    assert.equal(await play.locator(video).evaluate((v) => v.preload), 'none', 'nothing loads while far away')
    await play.locator(video).evaluate((v) => v.scrollIntoView({ block: 'center' }))
    await play.waitForFunction((s) => !document.querySelector(s).paused, video, { timeout: 15000 })
    await play.evaluate(() => scrollTo(0, 0))
    await play.waitForFunction((s) => document.querySelector(s).paused, video, { timeout: 15000 })
  } finally { await nogl.close() }
  for (const opts of [{ viewport: { width: 390, height: 844 } }, { viewport: DESKTOP, reducedMotion: 'reduce' }]) {
    const ctx = await browser.newContext(opts)
    const page = await ctx.newPage()
    await page.goto(`${BASE}/en/`)
    await page.waitForFunction(() => window.__journey)
    await page.locator(video).evaluate((v) => v.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(1000)
    assert.deepEqual(await page.locator(video).evaluate((v) => [v.paused, v.readyState, v.poster.endsWith('.webp')]), [true, 0, true], JSON.stringify(opts))
    await ctx.close()
  }
})

test('(task8-e) brands focus band: rows sharpen in the centre band; nothing blurred with reduced motion', async () => {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const ctx = await browser.newContext({ reducedMotion, viewport: DESKTOP })
    const page = await ctx.newPage()
    await page.goto(`${BASE}/en/`)
    await page.waitForFunction(() => window.__journey)
    // has-journey changes section heights (collections is tall), so scroll only after it is set
    if (reducedMotion === 'no-preference') await page.waitForSelector('html.has-journey #brands .wall[data-band]', { state: 'attached', timeout: 20000 })
    await page.locator('#brands .wall li').first().evaluate((el) => el.scrollIntoView({ block: 'center' }))
    if (reducedMotion === 'no-preference') await page.waitForSelector('#brands .wall li:first-child[data-in]', { state: 'attached', timeout: 10000 }) // Lenis eases the scroll in
    await page.waitForTimeout(900) // the sharpening transition
    const filters = await page.locator('#brands .wall li').evaluateAll((lis) => lis.map((li) => getComputedStyle(li).filter))
    if (reducedMotion === 'reduce') assert.ok(filters.every((f) => f === 'none'), filters.join())
    else {
      assert.match(filters[0], /^(none|blur\(0px\))$/, 'the centred row is sharp')
      assert.ok(filters.some((f) => /blur\((?!0px)/.test(f)), `rows outside the band are soft: ${filters.join()}`)
    }
    await ctx.close()
  }
})

// Task 8, fix round 1 --------------------------------------------------------------------------

/** A flick through CDP with explicit 16 ms timestamps (software GL stalls real-time input). */
async function flick(page, box, px) {
  const cdp = await page.context().newCDPSession(page)
  const t0 = Date.now() / 1000
  const x0 = box.x + box.width / 2
  const y = box.y + box.height / 2
  const send = (type, x, t) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, timestamp: t0 + t })
  await send('mousePressed', x0, 0)
  for (let i = 1; i <= 6; i++) await send('mouseMoved', x0 + (i * px) / 6, i * 0.016)
  await send('mouseReleased', x0 + px, 6 * 0.016)
}

test('(task8-f) reduced motion: the 360° viewer has its own canvas in the stage; drag and ArrowRight turn it without coasting; colourways work', async () => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: DESKTOP })
  const page = await ctx.newPage()
  const errors = errorsOf(page)
  await page.goto(`${BASE}/en/`)
  await page.waitForFunction(() => window.__journey)
  await page.locator('#view-360').evaluate((el) => el.scrollIntoView())
  await page.waitForSelector('#view-360 .stage canvas', { state: 'visible', timeout: 30000 })
  await page.waitForSelector('#view-360 .stage[data-angle]', { state: 'attached', timeout: 30000 })
  const stage = page.locator('#view-360 .stage')
  const angle = async () => Number(await stage.getAttribute('data-angle'))
  const a0 = await angle()
  await stage.focus()
  await page.keyboard.press('ArrowRight')
  assert.ok(Math.abs((await angle()) - a0 - 0.2618) < 0.01, 'ArrowRight turns 15°')
  await flick(page, await stage.boundingBox(), 60)
  const a1 = await angle()
  assert.ok(Math.abs(a1 - a0 - 0.2618 - 0.6) < 0.02, `a 60px drag turned ${a1 - a0 - 0.2618} rad`)
  await page.waitForTimeout(800)
  assert.equal(await angle(), a1, 'no coast under reduced motion')
  const buttons = page.locator('#view-360 .swatch-buttons button')
  await buttons.nth(2).click()
  assert.equal(await buttons.nth(2).getAttribute('aria-pressed'), 'true')
  assert.equal(await page.locator('canvas:not(#view-360 canvas)').count(), 0, 'no journey canvas')
  assert.deepEqual(await page.evaluate(() => ['has-journey', 'lenis'].map((c) => document.documentElement.classList.contains(c))), [false, false])
  assert.deepEqual(errors, [])
  await ctx.close()
})

test('(task8-g) collections: the stage never goes empty at f=.4 through a tier drop or a fast scroll-back', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  const errors = errorsOf(page)
  const glbs = []
  page.on('request', (r) => r.url().endsWith('.glb') && glbs.push(r.url().split('/').pop()))
  await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }))
  await page.goto(`${BASE}/en/?e2e`)
  await page.waitForSelector('html.has-journey', { state: 'attached', timeout: 20000 })
  // Hold the tier at high (the hook also keeps the PerformanceMonitor from demoting it under software GL).
  await page.waitForFunction(() => typeof window.__setTier === 'function')
  await page.evaluate(() => window.__setTier('high'))
  await page.addStyleTag({ content: 'main, footer, .grain, .motion-toggle { visibility: hidden !important }' })
  // The frame's lit acetate is far brighter than the light pool behind it (red channel < 60 everywhere).
  const lit = async () => {
    const b64 = (await page.screenshot({ scale: 'css' })).toString('base64')
    return page.evaluate(async (b64) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d')
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, c.width, c.height).data
      let n = 0
      for (let i = 0; i < d.length; i += 4) if (d[i] > 90) n++
      return n
    }, b64)
  }
  const shows = async (label) => {
    const until = Date.now() + 30000
    while ((await lit()) < 500) assert.ok(Date.now() < until, `${label}: the frame never appeared`)
  }
  const neverEmpty = async (label, ms) => {
    for (const until = Date.now() + ms; Date.now() < until; ) {
      const n = await lit()
      assert.ok(n >= 500, `${label}: empty stage (${n} lit pixels)`)
    }
  }
  // Fast scroll-back first, on the high tier, where reloading the model would take seconds.
  await toCollections(page, 0.4 / 6)
  await shows('frame 0')
  await toCollections(page, 1.4 / 6)
  await shows('frame 1')
  await toCollections(page, 0.4 / 6)
  await neverEmpty('after a fast scroll-back', 2500)
  await page.evaluate(() => window.__setTier('low'))
  await neverEmpty('after the tier drop', 6000)
  assert.ok(glbs.includes('panto-low.glb'), `the low model loaded: ${glbs.join(', ')}`)
  assert.equal(glbs.filter((u) => u === 'panto.glb').length, 1, `frame 0 was not reloaded on the way back: ${glbs.join(', ')}`)
  assert.deepEqual(errors, [])
  await page.close()
})

test('(task8-h) one "Pause motion" toggle pauses the ambient video and the grain, and is remembered', async () => {
  // No WebGL: the video's tier stays what width and cores say (see task8-d).
  const nogl = await chromium.launch({ args: ['--disable-webgl', '--disable-gpu'] })
  try {
    const page = await (await nogl.newContext({ viewport: DESKTOP })).newPage()
    await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }))
    const video = '#optometrist video'
    const grain = () => page.locator('.grain').evaluate((g) => getComputedStyle(g).animationPlayState)
    const toVideo = () => page.locator(video).evaluate((v) => v.scrollIntoView({ block: 'center' }))
    await page.goto(`${BASE}/en/`)
    const pause = page.getByRole('button', { name: 'Pause motion' })
    await pause.waitFor({ timeout: 10000 })
    await toVideo()
    await page.waitForFunction((s) => !document.querySelector(s).paused, video, { timeout: 15000 })
    assert.equal(await grain(), 'running')
    await pause.click()
    assert.equal(await page.locator(video).evaluate((v) => v.paused), true, 'video paused')
    assert.equal(await grain(), 'paused', 'grain stopped')
    await page.reload()
    const play = page.getByRole('button', { name: 'Play motion' })
    await play.waitFor({ timeout: 10000 })
    await toVideo()
    await page.waitForTimeout(1500)
    assert.equal(await page.locator(video).evaluate((v) => v.paused), true, 'still paused after a reload')
    assert.equal(await grain(), 'paused')
    await play.click()
    await page.waitForFunction((s) => !document.querySelector(s).paused, video, { timeout: 15000 })
    assert.equal(await grain(), 'running')
  } finally { await nogl.close() }
})

test('(task9-a) deep link /en/#visit shows the Visit heading within 3s with the journey section active; panel readable; credit follows the data source', async () => {
  // Its own browser: pages other tests leave open keep rendering on software GL and starve the 3 s budget.
  const b = await chromium.launch({ args: GL_ARGS })
  try {
  const page = await b.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`${BASE}/en/#visit`)
  const h = page.getByRole('heading', { name: 'Find us' })
  await h.waitFor({ state: 'visible', timeout: 3000 })
  await page.waitForFunction(() => window.__journey?.sections.visit.active === true, null, { timeout: 3000 })
  await page.waitForSelector('canvas', { state: 'visible', timeout: 30000 })
  await page.waitForFunction(() => +getComputedStyle(document.querySelector('#visit .panel')).opacity > 0.9, null, { timeout: 10000 })
  const box = await h.boundingBox()
  assert.ok(box.y >= 0 && box.y + box.height <= 800, 'heading inside the viewport')
  const src = (await (await fetch(`${BASE}/map/paphos.json`)).json()).source
  const credit = await page.locator('#visit .credit').innerText()
  assert.equal(/OpenStreetMap/.test(credit), src === 'osm')
  assert.deepEqual(errors, [])
  } finally { await b.close() }
})

test('(task9-b) the Visit panel never depends on the 3D map: with paphos.json blocked, address, phone and hours stay visible at visit progress 0.9', async () => {
  const b = await chromium.launch({ args: GL_ARGS })
  try {
    const page = await b.newPage({ viewport: { width: 1280, height: 800 } })
    await page.route('**/map/paphos.json', (r) => r.abort())
    await page.goto(`${BASE}/en/`)
    await page.waitForSelector('canvas', { state: 'visible', timeout: 30000 })
    await page.waitForSelector('html.has-journey', { state: 'attached' })
    await page.evaluate(() => { const el = document.getElementById('visit'); scrollTo(0, el.getBoundingClientRect().top + scrollY + 0.9 * (el.offsetHeight - innerHeight)) })
    await page.waitForFunction(() => Math.abs(window.__journey.sections.visit.progress - 0.9) < 0.01)
    await page.waitForTimeout(1500)
    assert.equal(await page.locator('#visit .panel').evaluate((e) => getComputedStyle(e).opacity), '1')
    for (const loc of [page.locator('#visit address'), page.locator('#visit a[href="tel:+35726935333"]'), page.locator('#visit .hours')]) {
      assert.ok(await loc.isVisible())
      const r = await loc.boundingBox()
      assert.ok(r.y >= 0 && r.y + r.height <= 800)
    }
    // the same at progress 0.1, before the dive has arrived: nothing hides the panel without the map
    await page.evaluate(() => { const el = document.getElementById('visit'); scrollTo(0, el.getBoundingClientRect().top + scrollY + 0.1 * (el.offsetHeight - innerHeight)) })
    await page.waitForTimeout(800)
    assert.equal(await page.locator('#visit .panel').evaluate((e) => getComputedStyle(e).opacity), '1')
    await page.close()
  } finally { await b.close() }
})

test('(task9-c) the skip link lands on the Visit content under Lenis; panel text keeps 4.5:1 over the brightest possible scene', async () => {
  const b = await chromium.launch({ args: GL_ARGS })
  try {
    const page = await b.newPage({ viewport: { width: 1280, height: 800 } })
    await page.goto(`${BASE}/en/`)
    await page.waitForSelector('canvas', { state: 'visible', timeout: 30000 })
    await page.waitForSelector('html.has-journey', { state: 'attached' })
    await page.locator('a.skip').click({ force: true })
    await page.waitForFunction(() => window.__journey.sections.visit.active, null, { timeout: 5000 })
    await page.waitForFunction(() => +getComputedStyle(document.querySelector('#visit .panel')).opacity > 0.9, null, { timeout: 8000 })
    const box = await page.getByRole('heading', { name: 'Find us' }).boundingBox()
    assert.ok(box.y >= 0 && box.y + box.height <= 800)
    // worst case: a white pixel behind the panel
    const ratio = await page.evaluate(() => {
      const panel = document.querySelector('#visit .panel')
      const label = document.querySelector('#visit .hours th')
      const parse = (s) => s.match(/[\d.]+/g).map(Number)
      const [pr, pg, pb, pa = 1] = parse(getComputedStyle(panel).backgroundColor)
      const bg = [pr, pg, pb].map((v) => v * pa + 255 * (1 - pa))
      const fg = parse(getComputedStyle(label).color).slice(0, 3)
      const L = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
      const [a, c] = [L(fg), L(bg)]
      return (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05)
    })
    assert.ok(ratio >= 4.5, `contrast ${ratio.toFixed(2)}`)
    await page.close()
  } finally { await b.close() }
})

// Task 10a --------------------------------------------------------------------------------------

test('(task10a-a) /el/: Latin names carry lang="en"; reviews and footer have headings; footer/quiet links have a 44px hit area', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(`${BASE}/el/`)
  assert.equal(await page.locator('#collections h4 > span[lang="en"]').count(), 6)
  assert.equal(await page.locator('#brands li[lang="en"]').count(), 13)
  assert.equal(await page.locator('footer a[href*="instagram"][lang="en"]').count(), 1)
  assert.equal(await page.locator('#reviews h2').count(), 1)
  assert.equal(await page.locator('footer h2').count(), 1)
  for (const sel of ['footer a', '.quiet', '.btn', 'a.skip']) {
    for (const el of await page.locator(sel).all()) {
      const h = await el.evaluate((e) => e.getBoundingClientRect().height) // the padded box itself; the negative margin only cancels the layout cost
      assert.ok(h >= 43.5, `${sel} hit height ${h}`)
    }
  }
  await page.close()
})

test('(task10a-b) __setTier exists only with ?e2e; the open-now client payload carries no whole dictionary', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(`${BASE}/en/`)
  await page.waitForFunction(() => window.__journey)
  assert.equal(await page.evaluate(() => typeof window.__setTier), 'undefined')
  await page.goto(`${BASE}/en/?e2e`)
  await page.waitForFunction(() => typeof window.__setTier === 'function')
  const html = await (await fetch(`${BASE}/en/`)).text()
  assert.ok(!html.includes('metaDescription'), 'the dictionary is not serialised into the page')
  await page.close()
})

test('(task10a-c) no WebGL: the still sits behind #top only, not behind later sections', async () => {
  const b = await chromium.launch({ args: ['--disable-webgl', '--disable-gpu'] })
  try {
    const page = await b.newPage({ viewport: DESKTOP })
    await page.goto(`${BASE}/en/`)
    await page.waitForSelector('img.still', { state: 'attached' })
    const hit = () => page.evaluate(() => {
      const img = document.querySelector('img.still')
      const r = img.getBoundingClientRect()
      return { inTop: !!img.closest('#top'), visible: document.elementsFromPoint(innerWidth / 2, 2).includes(img) }
    })
    assert.deepEqual(await hit(), { inTop: true, visible: true })
    await page.locator('#brands').scrollIntoViewIfNeeded()
    await page.waitForTimeout(300)
    assert.equal((await hit()).visible, false, 'the still is clipped away below the opening')
    await page.close()
  } finally { await b.close() }
})

test('(task10a-d) the scene loop does not measure the layout every frame', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.addInitScript(() => {
    window.__rects = 0
    const g = Element.prototype.getBoundingClientRect
    Element.prototype.getBoundingClientRect = function () { window.__rects++; return g.call(this) }
  })
  const errors = errorsOf(page)
  await page.goto(`${BASE}/en/`)
  await page.waitForSelector('html.has-journey', { state: 'attached', timeout: 20000 })
  await toCollections(page, 0.4 / 6 + 0.06) // f > MACRO_END: the portrait box is read every frame
  await page.waitForTimeout(500)
  const [r0, f0] = await page.evaluate(() => [window.__rects, window.__journey.frame])
  await page.waitForTimeout(1500)
  const [r1, f1] = await page.evaluate(() => [window.__rects, window.__journey.frame])
  assert.ok(f1 - f0 > 5, 'frames advanced')
  assert.ok(r1 - r0 < (f1 - f0) / 4, `${r1 - r0} rect reads in ${f1 - f0} frames`)
  assert.deepEqual(errors, [])
  await page.close()
})

// Task 10b --------------------------------------------------------------------------------------

test('(task10b-a) jumping straight into the map section renders the town (not a black canvas), desktop and phone', async () => {
  const sharp = require('sharp')
  for (const vp of [DESKTOP, { width: 390, height: 800 }]) {
    const page = await browser.newPage({ viewport: vp })
    await page.goto(`${BASE}/en/`)
    await page.waitForSelector('html.has-journey', { state: 'attached', timeout: 20000 })
    await page.evaluate(() => { const el = document.getElementById('visit'); scrollTo({ top: el.getBoundingClientRect().top + scrollY + 0.3 * (el.offsetHeight - innerHeight), behavior: 'instant' }) })
    await page.waitForSelector('html.map-ready', { state: 'attached', timeout: 20000 })
    await page.waitForTimeout(1000)
    const stats = await sharp(await page.screenshot()).stats()
    assert.ok(stats.channels[0].mean > 60, `${vp.width}px: mean red ${stats.channels[0].mean}`)
    await page.close()
  }
})

test('(task10b-b) the journey still starts without paint timing (old browsers, background tabs)', async () => {
  const b = await chromium.launch({ args: GL_ARGS })
  try {
    const page = await b.newPage({ viewport: DESKTOP })
    await page.addInitScript(() => {
      const observe = PerformanceObserver.prototype.observe
      PerformanceObserver.prototype.observe = function (o) { return o && o.type === 'paint' ? undefined : observe.call(this, o) }
      const get = performance.getEntriesByType.bind(performance)
      performance.getEntriesByType = (t) => (t === 'paint' ? [] : get(t))
      const byName = performance.getEntriesByName.bind(performance)
      performance.getEntriesByName = (n, t) => (n === 'first-contentful-paint' || n === 'first-paint' || t === 'paint' ? [] : byName(n, t))
    })
    await page.goto(`${BASE}/en/`)
    await page.waitForSelector('canvas', { state: 'visible', timeout: 30000 }) // after the 3 s fallback
    await page.waitForSelector('html.has-journey', { state: 'attached' })
    await page.close()
  } finally { await b.close() }
})

test('(task10b-c) deep link /en/#visit before the journey mounts: heading in view, then the town renders (not black)', async () => {
  const sharp = require('sharp')
  const b = await chromium.launch({ args: GL_ARGS })
  try {
    const page = await b.newPage({ viewport: DESKTOP })
    await page.goto(`${BASE}/en/#visit`)
    await page.waitForSelector('html.map-ready', { state: 'attached', timeout: 40000 })
    await page.waitForTimeout(1000)
    const box = await page.getByRole('heading', { name: 'Find us' }).boundingBox()
    assert.ok(box.y >= 0 && box.y + box.height <= DESKTOP.height, 'heading inside the viewport')
    const stats = await sharp(await page.screenshot({ clip: { x: 0, y: 0, width: DESKTOP.width, height: 300 } })).stats()
    assert.ok(stats.channels[0].mean > 40, `mean red ${stats.channels[0].mean}`)
    await page.close()
  } finally { await b.close() }
})
