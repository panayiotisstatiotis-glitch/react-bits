import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startSite } from '../serve.mjs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const PORT = 4791
const BASE = `http://127.0.0.1:${PORT}`
import { SHOP } from '../../src/lib/shop.ts'
import { getDict } from '../../src/i18n/index.ts'
import { BRANDS } from '../../src/content/brands.ts'
import { PHOTOS } from '../../src/content/photos.ts'
import { SITE_URL } from '../../src/lib/seo.ts'
import { FRAMES } from '../../src/content/frames.ts'
const GOOGLE = SHOP.googleDirections
const APPLE = SHOP.appleDirections
const DESKTOP = { width: 1280, height: 800 }
const FULL = ['09:00–13:00', '15:00–19:00']
// Monday first; null = closed
const WEEK = [FULL, FULL, ['09:00–13:00'], FULL, FULL, ['09:00–14:00'], null]

let site, browser
before(async () => {
  site = await startSite({ dist: '.next', port: PORT }) // the real build (npm run build)
  browser = await chromium.launch()
})
after(async () => {
  await browser?.close()
  await site?.stop()
})

for (const locale of ['en', 'el', 'ru']) {
  test(`raw HTML has phone, address, all hours rows [${locale}]`, async () => {
    const html = await (await fetch(`${BASE}/${locale}/`)).text()
    assert.ok(html.includes(SHOP.phone))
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

test('no horizontal overflow at 320px on /el/, /ru/ and /b/ru/; header controls have a 44px hit area', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } })
  await page.goto(`${BASE}/el/`)
  assert.ok((await page.evaluate(() => document.scrollingElement.scrollWidth)) <= 320)
  await assertHitAreas(page, ['.call', '.menu-btn', '.btn'])
  for (const path of ['/ru/', '/b/ru/']) { // Russian runs longest
    await page.goto(BASE + path)
    assert.ok((await page.evaluate(() => document.scrollingElement.scrollWidth)) <= 320, path)
  }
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
  assert.equal(await page.locator('#brands ul:not([aria-hidden]) li[lang="en"]').count(), 13)
  assert.equal(await page.locator('footer a[href*="instagram"][lang="en"]').count(), 1)
  assert.equal(await page.locator('#reviews h2').count(), 1)
  assert.equal(await page.locator('footer h2').count(), 1)
  await assertHitAreas(page, ['footer a', '.btn', '.call', '.nav a', '.site-header .lang a', '.marquee-pause', '#reviews .more'])
  await page.close()
})

const returning = () => { try { sessionStorage.setItem('intro', '1') } catch {} } // no opening: the final state at once
const captionIs = (page, n) => page.waitForFunction((n) => document.querySelector('.lb-caption').textContent.startsWith(`${n} / 11`), n)

test('gallery: a photo opens the viewer; arrows, Esc, focus back on the photo last seen', async () => {
  const ctx = await browser.newContext({ viewport: DESKTOP })
  await ctx.addInitScript(returning)
  const page = await ctx.newPage()
  await page.goto(`${BASE}/en/`)
  const shots = page.locator('.gallery .shot')
  assert.equal(await shots.count(), 11)
  await shots.nth(0).scrollIntoViewIfNeeded()
  await shots.nth(2).click()
  const dialog = page.locator('dialog.lightbox')
  assert.equal(await dialog.evaluate((d) => d.open), true)
  await captionIs(page, 3)
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).overflow), 'hidden')
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Close photo viewer')
  await page.keyboard.press('ArrowRight')
  await captionIs(page, 4)
  await page.keyboard.press('Escape')
  // The dialog's close event (one task after it closes) moves focus to the photo last seen.
  await page.waitForFunction(() => [...document.querySelectorAll('.gallery .shot')].indexOf(document.activeElement) === 3)
  assert.equal(await page.locator('dialog.lightbox').evaluate((d) => d.open), false)
  await ctx.close()
})

test('gallery: arrow keys move between photos; the group links scroll the strip, not the page', async () => {
  const ctx = await browser.newContext({ viewport: DESKTOP })
  await ctx.addInitScript(returning)
  const page = await ctx.newPage()
  await page.goto(`${BASE}/en/`)
  await page.locator('.gallery .shot').first().focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.gallery .shot')].indexOf(document.activeElement)), 1)
  const kids = page.locator('.jump a', { hasText: 'Kids' })
  await kids.scrollIntoViewIfNeeded()
  const y = await page.evaluate(() => scrollY)
  await kids.click()
  await page.waitForFunction(() => {
    const g = document.querySelector('.gallery')
    return Math.abs(g.scrollLeft - Math.min(document.getElementById('c-kids').offsetLeft - g.querySelector('.group').offsetLeft, g.scrollWidth - g.clientWidth)) < 2
  })
  assert.equal(await page.evaluate(() => scrollY), y)
  await ctx.close()
})

test('gallery: a mouse drag moves the strip, lands on a photo and does not open the viewer; the lens follows the mouse', async () => {
  const ctx = await browser.newContext({ viewport: DESKTOP })
  await ctx.addInitScript(returning)
  const page = await ctx.newPage()
  await page.goto(`${BASE}/en/`)
  await page.locator('.gallery').scrollIntoViewIfNeeded()
  await page.waitForTimeout(1000) // the photos wipe in first (clip-path also clips the pointer)
  const box = await page.locator('.gallery .shot').nth(1).boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForFunction(() => document.querySelector('.lens').hasAttribute('data-on'))
  assert.match(await page.locator('.lens').evaluate((l) => l.style.backgroundImage), /\/photos\/optical-stairs-/)
  await page.mouse.down()
  for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + box.width / 2 - i * 30, box.y + box.height / 2)
  await page.mouse.up()
  await page.waitForFunction(() => !document.querySelector('.gallery').hasAttribute('data-dragging'))
  const { left, snaps } = await page.evaluate(() => {
    const g = document.querySelector('.gallery')
    const li = [...g.querySelectorAll('li')]
    return { left: g.scrollLeft, snaps: li.map((x) => Math.min(x.offsetLeft - li[0].offsetLeft, g.scrollWidth - g.clientWidth)) }
  })
  assert.ok(left > 0, 'the strip moved')
  assert.ok(snaps.some((p) => Math.abs(p - left) < 1), `rests on a photo (${left})`)
  assert.equal(await page.locator('dialog.lightbox').evaluate((d) => d.open), false)
  await ctx.close()
})

test('phone: the menu has the hours; a swipe in the viewer moves to the next photo', async () => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })
  await ctx.addInitScript(returning)
  const page = await ctx.newPage()
  await page.goto(`${BASE}/en/`)
  await page.click('.menu-btn[aria-controls="menu"]')
  assert.equal(await page.locator('#menu .hours tr').count(), 7)
  await page.keyboard.press('Escape')
  await page.locator('.gallery .shot').first().scrollIntoViewIfNeeded()
  await page.locator('.gallery .shot').first().tap()
  await page.waitForFunction(() => document.querySelector('dialog.lightbox').open)
  // Real touch input (a synthesized scroll gesture does not reach the track); the track's own snap does the rest.
  const cdp = await ctx.newCDPSession(page)
  const swipe = async (x0, x1, hold = 0) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: 400 }] })
    for (let i = 1; i <= 12; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / 12, y: 400 }] })
      await page.waitForTimeout(16)
    }
    await page.waitForTimeout(hold)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  await swipe(300, 80)
  await captionIs(page, 2)
  await swipe(300, 230, 300) // short and held still before letting go: springs back (a quick flick would move on)
  await page.waitForTimeout(800)
  await captionIs(page, 2)
  await ctx.close()
})

test('marquee: pauses on hover and with its checkbox; reduced motion: still list, no copy, nothing hidden by the reveal', async () => {
  const ctx = await browser.newContext({ viewport: DESKTOP })
  await ctx.addInitScript(returning)
  const page = await ctx.newPage()
  await page.goto(`${BASE}/en/`)
  const state = () => page.locator('.marquee-track').evaluate((t) => getComputedStyle(t).animationPlayState)
  assert.equal(await state(), 'running')
  await page.locator('.marquee').hover()
  assert.equal(await state(), 'paused')
  await page.mouse.move(5, 5)
  await page.locator('.marquee-pause input').check()
  assert.equal(await state(), 'paused')
  await ctx.close()

  const still = await browser.newContext({ viewport: DESKTOP, reducedMotion: 'reduce' })
  const p2 = await still.newPage()
  await p2.goto(`${BASE}/en/`)
  assert.equal(await p2.locator('.marquee-track').evaluate((t) => getComputedStyle(t).animationName), 'none')
  assert.equal(await p2.locator('.marquee ul[aria-hidden]').isVisible(), false)
  assert.equal(await p2.locator('.marquee-pause').isVisible(), false)
  await p2.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
  await p2.waitForTimeout(300)
  assert.equal(await p2.locator('[data-reveal="out"]').count(), 0)
  await still.close()
})

// True when the element is what a click at its centre lands on (nothing drawn over it takes the click).
const onTop = (page, sel) => page.locator(sel).first().evaluate((el) => {
  const r = el.getBoundingClientRect()
  return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
})

test('prelude: glasses over the strip, name spelled, Directions free; scrolling past it clears the veil; reduced motion: none of it', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(`${BASE}/en/`)
  const veil = () => page.locator('.veil').evaluate((v) => ({ visibility: getComputedStyle(v).visibility, opacity: +getComputedStyle(v).opacity }))
  const brand = () => page.locator('.site-header > .brand').evaluate((b) => +getComputedStyle(b).opacity)
  assert.deepEqual(await veil(), { visibility: 'visible', opacity: 1 })
  assert.equal(await page.locator('.veil-name').textContent(), SHOP.name.replace(' ', ''))
  assert.equal(await brand(), 0) // the spelled name stands in for the header's
  assert.equal(await onTop(page, '.hero-info [data-directions]'), true)
  assert.equal(await onTop(page, '.clip-toggle'), false) // the veil takes the click, not the hidden button
  const d = await page.evaluate(() => innerHeight * 0.8) // --prelude-d
  assert.ok(Math.abs((await page.evaluate(() => document.querySelector('#collections').getBoundingClientRect().top - document.querySelector('#top').getBoundingClientRect().bottom)) - d) < 1)
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), d)
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.veil')).visibility === 'hidden')
  assert.equal(await brand(), 1)
  assert.equal(await page.locator('#top').evaluate((s) => Math.round(s.getBoundingClientRect().top)), 64) // right under the header
  assert.equal(await onTop(page, '.clip-toggle'), true)
  await page.close()

  const still = await browser.newContext({ viewport: DESKTOP, reducedMotion: 'reduce' })
  const p2 = await still.newPage()
  await p2.goto(`${BASE}/en/`)
  assert.equal(await p2.locator('.veil').isVisible(), false)
  assert.equal(await p2.locator('.site-header > .brand').evaluate((b) => getComputedStyle(b).opacity), '1')
  assert.equal(await p2.evaluate(() => document.querySelector('#collections').getBoundingClientRect().top - document.querySelector('#top').getBoundingClientRect().bottom), 0)
  assert.equal(await onTop(p2, '.strip .frame'), true) // nothing over the photos (the clip is a still here, with no toggle)
  await still.close()
})

test('reviews: the rating without a count, and five stars [en, el, ru]', async () => {
  for (const locale of ['en', 'el', 'ru']) {
    const html = await (await fetch(`${BASE}/${locale}/`)).text()
    const reviews = html.slice(html.indexOf('id="reviews"'), html.indexOf('id="visit"'))
    assert.ok(reviews.includes(`>${getDict(locale).reviews.rating}<`))
    assert.ok(!/\d\s*(reviews|κριτικές|отзыв)/.test(reviews), 'no review count')
    assert.equal((reviews.match(/<svg class="stars"[^]*?<\/svg>/)?.[0].match(/<path /g) ?? []).length, 5)
  }
})

// Site B: the Mediterranean daylight version at /b/ (its own layout and styles; the footer is the cinematic one).
// Site A's palette (src/styles/tokens.css), read from A's own page, so B is checked against A itself.
const paletteOfA = async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(`${BASE}/en/`)
  const colours = await page.evaluate(() => Object.fromEntries(['obsidian', 'espresso', 'umber', 'bone', 'taupe', 'accent'].map((name) => {
    const probe = document.body.appendChild(document.createElement('i'))
    probe.style.color = `var(--${name})`
    const rgb = getComputedStyle(probe).color
    probe.remove()
    return [name, rgb]
  })))
  await page.close()
  return colours
}

test('B colours: site A\'s palette, made glossy: lacquer surfaces, polished gold buttons, gold-rimmed photo arches', async () => {
  const a = await paletteOfA()
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(`${BASE}/b/en/`)
  const style = (sel, ...props) => page.locator(sel).first().evaluate((el, props) => props.map((p) => getComputedStyle(el)[p]), props)
  assert.deepEqual(await style('body', 'backgroundColor', 'color'), [a.obsidian, a.bone])
  const [callText, callBg] = await style('main a[href^="tel:"]', 'color', 'backgroundImage') // the opening's Call: polished gold
  assert.equal(callText, a.obsidian)
  assert.match(callBg, /gradient/)
  assert.equal((await style(`#reviews a[href="${SHOP.reviewsUrl}"]`, 'color'))[0], a.accent)
  for (const sel of ['header', '#optometrist > div']) assert.match((await style(sel, 'backgroundImage'))[0], /gradient/, `${sel} has a sheen`)
  // A gold rim drawn under a transparent border: the photo inside is untouched.
  const [rim, rimBg] = await style('#collections picture', 'borderTopWidth', 'backgroundImage')
  assert.equal(rim, '2px')
  assert.match(rimBg, /gradient.*gradient/)
  await page.close()
})

test('B shell: own layout, no site A styles, the main site untouched', async () => {
  const r = await fetch(`${BASE}/b/en/`)
  assert.ok(r.ok, `/b/en/ responds (${r.status})`)
  const html = await r.text()
  assert.match(html, /<html lang="en"/)
  assert.ok(!html.includes('class="site-header"'), 'B does not use the main site header')
  assert.ok(!(await (await fetch(`${BASE}/en/`)).text()).includes('bg-obsidian'), 'the main site does not load B styles')
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(`${BASE}/b/en/`)
  assert.match(await page.evaluate(() => getComputedStyle(document.body).fontFamily), /Manrope/)
  await page.close()
})

test("Google is told site B is the main site: both versions' home pages name site B's page, and the shop's details link there", async () => {
  const page = await browser.newPage()
  for (const [path, l] of [['/b/el/', 'el'], ['/en/', 'en']]) {
    await page.goto(`${BASE}${path}`)
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), `${SITE_URL}/b/${l}/`, path)
    assert.equal(await page.locator('link[rel="alternate"][hreflang="x-default"]').getAttribute('href'), `${SITE_URL}/b/en/`, path)
    assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'), `${SITE_URL}/b/${l}/`, path)
    assert.equal(JSON.parse(await page.locator('script[type="application/ld+json"]').first().textContent()).url, `${SITE_URL}/b/${l}/`, path)
  }
  await page.close()
})

test('B opening: name, Call and Directions in the first phone screen; the bar leaves before the footer; the language switch stays on B', async () => {
  const t = getDict('en')
  const page = await browser.newPage({ viewport: { width: 375, height: 667 } })
  await page.goto(`${BASE}/b/en/`)
  assert.equal((await page.locator('h1').textContent()).trim(), t.hero.label)
  const onScreen = (href) => page.locator(`a[href="${href}"]`).evaluateAll((as) => as.some((a) => {
    const r = a.getBoundingClientRect()
    return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight
  }))
  assert.ok(await onScreen(SHOP.phoneHref), 'a Call link in the first screen')
  assert.ok(await onScreen(SHOP.googleDirections), 'a Directions link in the first screen')
  assert.equal(await page.locator('header a[hreflang="el"]').getAttribute('href'), '/b/el/')
  assert.equal(await page.locator('header a[hreflang="ru"]').getAttribute('href'), '/b/ru/')
  assert.equal(await page.locator('[data-action-bar] a[href="#visit"]').count(), 1) // today's hours, one tap away
  const barInView = () => page.locator('[data-action-bar]').evaluate((b) => { const r = b.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0 })
  await page.evaluate(() => scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) / 2, behavior: 'instant' }))
  assert.equal(await barInView(), true)
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
  assert.equal(await barInView(), false, 'the bar scrolls away before the footer')
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  const call = page.locator('main a[href^="tel:"]:visible').first() // on phones, the bar's
  await call.focus()
  assert.notEqual(await call.evaluate((a) => getComputedStyle(a).outlineStyle), 'none')
  // One Call and one Directions in a taller phone's first screen, not the opening's pair as well.
  await page.setViewportSize({ width: 375, height: 812 })
  const shown = (href) => page.locator(`main a[href="${href}"]`).evaluateAll((as) => as.filter((a) => { const r = a.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight }).length)
  assert.equal(await shown(SHOP.phoneHref), 1, 'one Call link on screen')
  assert.equal(await shown(SHOP.googleDirections), 1, 'one Directions link on screen')
  await page.close()
})

test('B inside and collections: video with a pause button, every brand, photos in three groups and never blown up; reduced motion: a still', async () => {
  const t = getDict('en')
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(`${BASE}/b/en/`)
  assert.equal((await page.locator('#inside h2').textContent({ timeout: 5000 })).trim(), t.b.inside)
  await page.locator('#inside').scrollIntoViewIfNeeded()
  await page.locator('#inside').getByRole('button', { name: t.hero.pause }).waitFor({ timeout: 5000 })
  const inside = await page.locator('#inside').textContent()
  for (const brand of BRANDS) assert.ok(inside.includes(brand), brand)
  const groups = await page.locator('#collections h3').evaluateAll((hs) => hs.map((h) => [h.textContent.trim(), h.parentElement.querySelectorAll('img').length]))
  assert.deepEqual(groups, ['optical', 'sun', 'kids'].map((g) => [t.collections[g], PHOTOS.filter((p) => p.group === g).length]))
  // The sources are 268px wide frames from the owner's video: never shown much bigger.
  const widest = () => page.locator('main img').evaluateAll((imgs) => Math.max(...imgs.map((i) => i.getBoundingClientRect().width)))
  assert.ok((await widest()) <= 300, 'no photo wider than 300px at 1440')
  await page.setViewportSize({ width: 375, height: 812 })
  assert.ok((await widest()) <= 300, 'no photo wider than 300px at 375')
  await page.close()

  const still = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const p2 = await still.newPage()
  await p2.goto(`${BASE}/b/en/`)
  await p2.locator('#inside').scrollIntoViewIfNeeded()
  await p2.waitForTimeout(500)
  assert.equal(await p2.locator('#inside button').count(), 0)
  assert.equal(await p2.locator('#inside video').evaluate((v) => v.paused), true)
  await still.close()
})

test('B optometrist, reviews and visit: credentials as written, rating with five stars, seven days of hours, maps links clickable above the phone bar', async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } })
  for (const locale of ['en', 'el', 'ru']) {
    const t = getDict(locale)
    await page.goto(`${BASE}/b/${locale}/`)
    assert.equal((await page.locator('#optometrist h2').textContent({ timeout: 5000 })).trim(), t.optometrist.name)
    const about = await page.locator('#optometrist').textContent()
    for (const k of ['role', 'lead', 'about', 'promise']) assert.ok(t.optometrist[k] && about.includes(t.optometrist[k]), `${locale}: ${k}`)
    assert.ok(about.includes('BSc (Hons), MCOptom'), 'her qualifications, exactly as she sent them')
    assert.deepEqual((await page.locator('#optometrist li').allTextContents()).map((s) => s.trim()), t.optometrist.services)
    const portrait = page.locator('#optometrist img')
    await portrait.scrollIntoViewIfNeeded()
    assert.equal(await portrait.getAttribute('alt'), t.optometrist.photo, 'her photo, described')
    assert.ok(await portrait.evaluate(async (img) => { await img.decode(); return img.naturalWidth > 0 }), 'her photo loads')
    assert.ok((await page.locator('#reviews').textContent()).includes(t.reviews.rating), 'the rating sentence')
    assert.equal(await page.locator('#reviews svg').evaluateAll((svgs) => svgs.some((s) => s.querySelectorAll('path').length === 5)), true)
    assert.equal(await page.locator(`#reviews a[href="${SHOP.reviewsUrl}"]`).count(), 1)
    assert.equal(await page.locator('#visit tbody tr').count(), 7)
    for (const href of [SHOP.googleDirections, SHOP.appleDirections, SHOP.phoneHref]) assert.ok((await page.locator(`#visit a[href="${href}"]`).count()) >= 1, href)
    assert.ok((await page.locator('#visit').textContent()).includes(t.b.sign), 'the shopfront caption')
  }
  // Scrolled until the Maps link sits 100px above the bottom edge, the phone bar must not take its tap.
  const maps = `#visit a[href="${SHOP.googleDirections}"]`
  await page.locator(maps).evaluate((a) => { a.scrollIntoView({ block: 'end', behavior: 'instant' }); scrollBy({ top: 100, behavior: 'instant' }) })
  assert.equal(await onTop(page, maps), true)
  await page.close()
})

test('B myopia: its own section between Constantina and the reviews, with the three lenses, in every language', async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } })
  for (const locale of ['en', 'el', 'ru']) {
    const t = getDict(locale)
    await page.goto(`${BASE}/b/${locale}/`)
    const ids = await page.locator('main section[id]').evaluateAll((all) => all.map((e) => e.id))
    assert.deepEqual(ids.slice(ids.indexOf('optometrist'), ids.indexOf('reviews') + 1), ['optometrist', 'myopia', 'reviews'], locale)
    const section = page.locator('#myopia')
    assert.equal((await section.locator('h2').textContent()).trim(), t.myopia.title)
    const text = await section.textContent()
    for (const k of ['intro', 'have', 'care']) assert.ok(t.myopia[k] && text.includes(t.myopia[k]), `${locale}: ${k}`)
    assert.deepEqual((await section.locator('li').allTextContents()).map((s) => s.trim()), ['HOYA MiYOSMART®', 'ZEISS MyoCare®', 'ESSILOR Stellest®'])
    assert.equal(text.includes('Myopia Management'), locale === 'el', 'the English term stands under the Greek heading only')
  }
  await page.close()
})

test('B Constantina and myopia: nothing is cut off or runs together, from a small phone to a computer', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 800 } })
  for (const locale of ['en', 'el', 'ru']) {
    await page.goto(`${BASE}/b/${locale}/`)
    await page.evaluate(() => document.fonts.ready)
    for (const width of [320, 390, 640, 768, 820, 1023, 1024, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      const { cut, outside, sideways } = await page.evaluate(() => ({
        cut: [...document.querySelectorAll('#optometrist *, #myopia *')]
          .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim().slice(0, 40)),
        // Where the lenses hold their names (tablets up), every corner of a name stays inside the round glass.
        outside: innerWidth < 640 ? [] : [...document.querySelectorAll('#myopia li')].filter((li) => {
          const c = li.getBoundingClientRect(), range = document.createRange()
          range.selectNodeContents(li)
          return Math.abs(c.width - c.height) > 1 || [...range.getClientRects()].some((r) => r.width && [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]]
            .some(([x, y]) => Math.hypot(x - c.left - c.width / 2, y - c.top - c.height / 2) > c.width / 2 - 4))
        }).map((li) => li.textContent.trim()),
        sideways: document.documentElement.scrollWidth > innerWidth,
      }))
      assert.deepEqual({ cut, outside, sideways }, { cut: [], outside: [], sideways: false }, `${locale} at ${width}px`)
    }
  }
  await page.close()
})

// Steps through the whole page so every lazy photo, the video and the footer get their turn.
const scrollThrough = async (page, each = async () => {}) => {
  const h = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y <= h; y += 300) {
    await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y)
    await page.waitForTimeout(40)
    await each()
  }
}

test('B whole page: footer in site A\'s colours, no overflow at 320 in Greek, no console errors; reduced motion: no animations', async () => {
  const t = getDict('en')
  const page = await browser.newPage({ viewport: DESKTOP })
  const errors = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${BASE}/b/en/`)
  assert.equal((await page.locator('footer h2').textContent()).trim(), t.tagline)
  assert.equal(await page.locator('footer').evaluate((f) => getComputedStyle(f).backgroundColor), (await paletteOfA()).obsidian)
  await scrollThrough(page)
  assert.deepEqual(errors, [])
  await page.close()

  // Greek is the longer language; the side arches drift while scrolling, so check at every step.
  const el = await browser.newPage({ viewport: { width: 320, height: 568 } })
  await el.goto(`${BASE}/b/el/`)
  let overflow = 0
  await scrollThrough(el, async () => { overflow = Math.max(overflow, await el.evaluate(() => document.documentElement.scrollWidth - innerWidth)) })
  assert.equal(overflow, 0)
  assert.deepEqual(await el.locator('main a').evaluateAll((as) => as.filter((a) => a.getBoundingClientRect().width > innerWidth).map((a) => a.textContent)), [])
  await el.close()

  const still = await browser.newContext({ viewport: DESKTOP, reducedMotion: 'reduce' })
  const p2 = await still.newPage()
  await p2.goto(`${BASE}/b/en/`)
  await scrollThrough(p2)
  assert.equal(await p2.evaluate(() => document.getAnimations().length), 0)
  await still.close()
})

// WCAG contrast ratio of two computed rgb() colours.
const contrast = (...colours) => {
  const lum = (c) => {
    const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [hi, lo] = colours.map(lum).sort((a, b) => b - a)
  return (hi + 0.05) / (lo + 0.05)
}

test('B keyboard: the focus ring stands out (3:1) on the page and on the footer', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(`${BASE}/b/en/`)
  await page.keyboard.press('Tab') // keyboard use, so focus() below shows the :focus-visible ring
  for (const [sel, ground] of [['main a[href^="tel:"]', 'body'], ['footer a', 'footer']]) {
    const link = page.locator(sel).first()
    await link.focus()
    await link.evaluate((a) => Promise.all(a.getAnimations().map((x) => x.finished))) // transition-colors fades the ring in
    const [style, ring, bg] = await link.evaluate((a, g) => [getComputedStyle(a).outlineStyle, getComputedStyle(a).outlineColor, getComputedStyle(a.closest(g)).backgroundColor], ground)
    assert.notEqual(style, 'none', `${sel} shows a ring`)
    assert.ok(contrast(ring, bg) >= 3, `${sel}: ring ${ring} on ${bg} is ${contrast(ring, bg).toFixed(2)}:1`)
  }
  await page.close()
})

test('B keyboard: tabbing from the top into the footer shows the focused link (the footer reveals on scroll only)', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(`${BASE}/b/en/`)
  for (let i = 0; i < 80 && !(await page.evaluate(() => !!document.activeElement.closest('footer'))); i++) await page.keyboard.press('Tab')
  const seen = () => {
    const a = document.activeElement
    if (!a.closest('footer')) return false
    const r = a.getBoundingClientRect()
    let opacity = 1
    for (let n = a; n; n = n.parentElement) opacity *= +getComputedStyle(n).opacity
    return opacity > 0.9 && a.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
  }
  await page.waitForFunction(seen, null, { timeout: 4000 }).catch(() => {})
  assert.equal(await page.evaluate(seen), true, `${await page.evaluate(() => document.activeElement.textContent.trim())} is focused and visible`)
  await page.close()
})

test('B prelude: an eye chart over the opening sharpens, then zooms through its O into the shop; reduced motion: none of it', async () => {
  const probe = async (reducedMotion) => {
    const ctx = await browser.newContext({ viewport: DESKTOP, reducedMotion })
    const page = await ctx.newPage()
    await page.goto(`${BASE}/b/en/`)
    const at = (f) => page.evaluate(async (f) => {
      scrollTo({ top: innerHeight * f, behavior: 'instant' })
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const c = document.querySelector('.b-chart'), cs = c && getComputedStyle(c)
      const blur = c && getComputedStyle(c.querySelector('.soft')).filter
      return { shown: !!c && cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0, blur,
        zoom: c ? getComputedStyle(c.querySelector('.zoom')).transform : 'none',
        h1: document.querySelector('#top h1').getBoundingClientRect().top }
    }, f)
    const r = [await at(0), await at(0.3), await at(0.6), await at(1.3)]
    await ctx.close()
    return r
  }
  const [rest, focused, mid, past] = await probe('no-preference')
  assert.ok(rest.shown, 'the chart covers the opening at the top of the page')
  assert.match(rest.blur, /blur/, 'its small lines start out of focus')
  assert.match(focused.blur, /^(none|blur\(0px\))$/, 'and come into focus as you scroll')
  assert.notEqual(mid.zoom, 'none', `then it zooms: ${mid.zoom}`)
  assert.ok(Math.abs(mid.h1 - rest.h1) < 2, `the opening holds still meanwhile: ${rest.h1} → ${mid.h1}`)
  assert.ok(!past.shown, 'and is gone after the prelude')
  assert.ok((await probe('reduce')).every((s) => !s.shown), 'reduced motion: no chart')
})

test('B motion review: footer actions arrive early with no lag; calm hovers; taps answer; collection photos stay put', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(`${BASE}/b/en/`)
  // Scrolled until the footer's top is a quarter down the screen, its Call link is fully there, right away.
  await page.evaluate(() => {
    const w = document.querySelector('footer').closest('div[style]') ?? document.querySelector('footer')
    scrollTo({ top: scrollY + w.getBoundingClientRect().top - innerHeight * 0.25, behavior: 'instant' })
  })
  await page.waitForTimeout(150) // a few frames, far less than a lagging scrub needs
  const call = await page.locator('footer a[href^="tel:"]').evaluate((a) => { let o = 1; for (let n = a; n; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o })
  assert.ok(call > 0.98, `footer Call fully visible: ${call}`)
  const pill = await page.locator('footer .footer-glass-pill').first().evaluate((p) => {
    const s = getComputedStyle(p)
    return { props: s.transitionProperty, longest: Math.max(...s.transitionDuration.split(',').map((d) => parseFloat(d) * (d.includes('ms') ? 1 : 1000))) }
  })
  assert.ok(pill.longest <= 200 && !pill.props.includes('box-shadow'), `pill hover transition: ${JSON.stringify(pill)}`)
  for (const sel of ['main a[href^="tel:"]', 'header a[href^="tel:"]']) {
    assert.ok(await page.locator(sel).first().evaluate((a) => a.className.includes('active:scale-')), `${sel} answers a tap`)
  }
  assert.equal(await page.locator('#collections picture').first().evaluate((p) => getComputedStyle(p).animationName), 'none')
  await page.close()
})

test('B on phones: no tap flash or tap delay, controls not text-selectable, hovers only for a real mouse, clear of the notch', async () => {
  const ctx = await browser.newContext({ ...require('playwright').devices['iPhone 14'] })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/b/en/`)
  const s = await page.evaluate(() => {
    const cs = (sel) => getComputedStyle(document.querySelector(sel))
    const css = [...document.styleSheets].flatMap((sh) => { try { return [...sh.cssRules] } catch { return [] } })
    const text = (r) => r.cssText
    const all = (rules) => rules.flatMap((r) => [r, ...(r.cssRules ? all([...r.cssRules]) : [])])
    const rules = all(css)
    // every :hover rule must sit inside a media rule asking for hover and a fine pointer
    const hoverOk = rules.filter((r) => r.selectorText?.includes(':hover')).every((r) => {
      for (let p = r.parentRule; p; p = p.parentRule) if (p.conditionText?.includes('pointer: fine') && p.conditionText.includes('hover: hover')) return true
      return false
    })
    return {
      tap: cs('html').webkitTapHighlightColor,
      touch: cs('[data-action-bar] a[href^="tel:"]').touchAction,
      select: cs('[data-action-bar] a[href^="tel:"]').userSelect,
      callout: cs('[data-action-bar] a[href^="tel:"]').webkitTouchCallout ?? 'default',
      hoverOk,
      sides: rules.some((r) => r.selectorText === 'body' && /safe-area-inset-left/.test(text(r))),
      footerBottom: /safe-area-inset-bottom/.test(document.querySelector('footer > div:last-child')?.className ?? ''),
      scheme: document.querySelector('meta[name="color-scheme"]')?.content,
    }
  })
  await ctx.close()
  assert.equal(s.tap, 'rgba(0, 0, 0, 0)', 'no grey tap flash')
  assert.equal(s.touch, 'manipulation', 'no tap delay')
  assert.equal(s.select, 'none', 'a long press does not select the Call label')
  assert.notEqual(s.callout, 'none', 'but the phone link keeps its Copy / Add to contacts callout')
  assert.ok(s.hoverOk, 'every hover rule is for a hovering, fine pointer only')
  assert.ok(s.sides, 'the page pads itself clear of the notch in landscape')
  assert.ok(s.footerBottom, 'the footer bottom bar clears the home indicator')
  assert.equal(s.scheme, 'dark')
})

test('B on desktop: visit actions on one row, current language marked, nav hover fades', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(`${BASE}/b/en/`)
  const tops = await page.locator('#visit .flex.flex-wrap > a').evaluateAll((as) => as.map((a) => Math.round(a.getBoundingClientRect().top)))
  assert.equal(new Set(tops).size, 1, `visit buttons wrap: ${tops}`)
  assert.equal(await page.locator(`#visit a[href="${SHOP.instagram}"]`).count(), 1, 'Instagram still linked in Find us')
  const cur = await page.locator('header .lang [aria-current]').evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color])
  assert.equal(cur[0], 'rgb(43, 34, 27)', 'current language sits on an umber pill')
  const other = await page.locator('header .lang a').first().evaluate((e) => getComputedStyle(e).color)
  assert.equal(other, 'rgb(163, 152, 134)', 'other languages quiet until hovered')
  assert.equal(await page.locator('#b-menu a').first().evaluate((e) => getComputedStyle(e).transitionDuration), '0.15s, 0.15s', 'menu links fade colour and background')
  await page.close()
})

test('B on computers: the header Call button shows the number, and the header still fits on one line', async () => {
  for (const [w, l] of [[1440, 'en'], [1280, 'ru'], [1280, 'el'], [1024, 'ru'], [768, 'ru']]) {
    const page = await browser.newPage({ viewport: { width: w, height: 800 } })
    await page.goto(`${BASE}/b/${l}/`)
    const call = page.locator(`header a[href="${SHOP.phoneHref}"]`)
    const r = await call.evaluate((a) => ({ text: a.innerText, h: a.getBoundingClientRect().height }))
    if (w >= 1280) assert.ok(r.text.includes(SHOP.phone), `${w} ${l}: number shown (${r.text})`)
    assert.ok(r.h < 50, `${w} ${l}: Call stays on one line (${r.h}px)`)
    const hh = await page.locator('header').evaluate((h) => h.getBoundingClientRect().height)
    assert.ok(hh < 80, `${w} ${l}: nothing in the header wraps (${hh}px)`)
    const tall = await page.locator('header a').evaluateAll((as) => as.filter((a) => a.offsetParent && a.getBoundingClientRect().height > 48).map((a) => a.innerText))
    assert.deepEqual(tall, [], `${w} ${l}: header links on two lines`)
    const over = await page.evaluate(() => { const h = document.querySelector('header'); return h.scrollWidth > h.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth })
    assert.equal(over, false, `${w} ${l}: header overflows`)
    await page.close()
  }
})

test('A on phones: hovers only for a real mouse, and the phone knows the page is dark', async () => {
  const ctx = await browser.newContext({ ...require('playwright').devices['iPhone 14'] })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/en/`)
  const ungated = await page.evaluate(() => {
    const out = []
    const walk = (rules, gated) => { for (const r of rules) {
      if (r.media) walk(r.cssRules, gated || (/hover:\s*hover/.test(r.media.mediaText) && /pointer:\s*fine/.test(r.media.mediaText)))
      else if (r.cssRules && !r.selectorText) walk(r.cssRules, gated)
      else if (r.selectorText && /:hover/.test(r.selectorText) && !gated) out.push(r.selectorText)
    } }
    for (const s of document.styleSheets) { try { walk(s.cssRules, false) } catch {} }
    return out
  })
  assert.deepEqual(ungated, [], 'every hover rule is for a hovering, fine pointer only')
  assert.equal(await page.locator('meta[name="color-scheme"]').getAttribute('content'), 'dark')
  await ctx.close()
})

test('B at every width: Home and Shop sit behind one Menu button at the left', async () => {
  const page = await browser.newPage({ viewport: { width: 820, height: 1000 } })
  await page.goto(`${BASE}/b/ru/`)
  const btn = page.locator('header button[popovertarget="b-menu"]')
  for (const w of [320, 390, 1440, 820]) {
    await page.setViewportSize({ width: w, height: 900 })
    assert.ok(await btn.isVisible(), `Menu button shown at ${w}px`)
    assert.equal(await btn.evaluate((b) => b.getAttribute('aria-label') || b.innerText.trim()), 'Меню', `Menu button named at ${w}px`)
    assert.deepEqual(await page.locator('header a:visible', { hasText: /Главная|Магазин/ }).allTextContents(), [], `no menu links in the bar at ${w}px`)
    const hh = await page.locator('header').evaluate((h) => h.getBoundingClientRect().height)
    assert.ok(hh < 80, `header stays one row at ${w}px (${hh}px)`)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `no sideways scroll at ${w}px`)
  }
  await btn.click()
  const menu = page.locator('#b-menu')
  await page.waitForTimeout(250)
  assert.ok(await menu.evaluate((m) => m.matches(':popover-open')), 'menu opens')
  assert.deepEqual(await menu.locator('a').allTextContents(), ['Главная', 'Магазин'])
  assert.equal(await menu.locator('a', { hasText: 'Главная' }).getAttribute('aria-current'), 'page', 'Home marked on the home page')
  const [b, m] = await Promise.all([btn.boundingBox(), menu.boundingBox()])
  assert.ok(m.y >= b.y + b.height && m.y - (b.y + b.height) < 24, `menu sits just under the button (${m.y} vs ${b.y + b.height})`)
  assert.ok(Math.abs(m.x - b.x) < 2, 'menu lines up with the button’s left edge')
  const name = await page.locator('header a', { hasText: 'Kyrillou Eyecare' }).boundingBox()
  assert.ok(b.x < name.x, 'Menu button sits at the left, before the name')
  await btn.click(); await page.waitForTimeout(250); await page.keyboard.press('Escape'); await page.waitForTimeout(250)
  assert.equal(await menu.evaluate((m) => m.matches(':popover-open')), false, 'Escape closes the menu')
  for (const w of [320, 390]) {
    await page.setViewportSize({ width: w, height: 800 })
    await btn.click(); await page.waitForTimeout(300)
    const r = await menu.boundingBox()
    assert.ok(r.x >= 4 && r.x + r.width <= w - 4, `menu stays on screen at ${w}px (${Math.round(r.x)}–${Math.round(r.x + r.width)})`)
    await page.keyboard.press('Escape'); await page.waitForTimeout(250)
  }
  await page.close()
})

const SALE = 'versace-ve2287-1002-87'

test('B shop: every frame, a brand filter, sale prices and a photo placeholder', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(`${BASE}/b/en/shop/`)
  assert.equal(await page.title(), 'Shop · Kyrillou Eyecare')
  assert.equal(await page.locator('h1').innerText(), 'Shop')
  const cards = page.locator('#frames a')
  assert.equal(await cards.count(), 60)
  const gucci = page.getByRole('button', { name: /^Gucci/ })
  await gucci.click()
  assert.equal(await cards.count(), 9)
  assert.equal(await gucci.getAttribute('aria-pressed'), 'true')
  assert.ok(await page.getByText('Showing 9', { exact: true }).isVisible())
  await page.getByRole('button', { name: /^All/ }).click()
  assert.equal(await cards.count(), 60)
  const sale = page.locator(`#frames a[href="/b/en/shop/${SALE}/"]`)
  const text = await sale.innerText()
  for (const s of ['Versace', 'VE2287', '€244', '−30%', 'Photo coming soon']) assert.ok(text.includes(s), `${s} in ${text}`)
  assert.ok((await sale.locator('del').innerText()).includes('€349'))
  assert.equal(await page.locator('footer').count(), 1, 'the site footer closes the shop too')
  await page.close()
})

test('B frame page: name, prices, Call to reserve, details, and the same frame in other languages', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(`${BASE}/b/en/shop/${SALE}/`)
  assert.equal(await page.title(), 'Versace VE2287 · Kyrillou Eyecare')
  assert.equal((await page.locator('h1').innerText()).replace(/\s+/g, ' '), 'Versace VE2287')
  const main = page.locator('main')
  const text = await main.innerText()
  for (const s of ['€244', '€349', '−30%', '1002/87', 'Gold frame, grey lenses', 'Photo coming soon', 'Call to reserve']) assert.ok(text.includes(s), s)
  assert.ok(await main.locator(`a[href="${SHOP.phoneHref}"]:visible`).first().isVisible(), 'Call to reserve')
  assert.ok(await main.locator(`a[href="${GOOGLE}"]`).isVisible(), 'Directions')
  assert.equal(await main.locator('a[href="/b/en/shop/"]').count(), 1, 'back to the shop')
  assert.equal(await page.locator('header a[hreflang="ru"]').getAttribute('href'), `/b/ru/shop/${SALE}/`)
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), `${SITE_URL}/b/en/shop/${SALE}/`)
  await page.close()
})

test('B shop on phones: Call to reserve stays at hand, and nothing scrolls sideways', async () => {
  const ctx = await browser.newContext({ ...require('playwright').devices['iPhone 14'] })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/b/en/shop/${SALE}/`)
  const call = page.locator(`main a[href="${SHOP.phoneHref}"]:visible`)
  assert.equal(await call.count(), 1, 'one Call to reserve on phones, in the bar')
  const h = page.viewportSize().height
  assert.ok((await call.boundingBox()).y + 48 <= h, 'on the first screen')
  await page.mouse.wheel(0, 500)
  await page.waitForTimeout(300)
  const box = await call.boundingBox()
  assert.ok(box.y > 0 && box.y + box.height <= h, 'and still on screen after scrolling')
  await ctx.close()
  const small = await browser.newPage({ viewport: { width: 320, height: 640 } })
  for (const path of ['/b/ru/shop/', '/b/ru/shop/ray-ban-rb4940-6834-87/', '/b/el/shop/', `/b/el/shop/${SALE}/`]) {
    await small.goto(BASE + path)
    assert.equal(await small.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, path)
  }
  await small.close()
})

test('B leads to the shop from the menu and Collections; on the shop the menu leads home', async () => {
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(`${BASE}/b/en/`)
  assert.equal(await page.locator('#b-menu a[href="/b/en/shop/"]').textContent(), 'Shop')
  await page.goto(`${BASE}/b/en/shop/`)
  assert.equal(await page.locator('#b-menu a[href="/b/en/shop/"]').getAttribute('aria-current'), 'page')
  assert.equal(await page.locator('#b-menu a', { hasText: 'Home' }).getAttribute('href'), '/b/en/')
  assert.equal(await page.locator('header a', { hasText: 'Kyrillou Eyecare' }).getAttribute('href'), '/b/en/')
  assert.equal(await page.locator('header a[hreflang="el"]').getAttribute('href'), '/b/el/shop/')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/b/en/`)
  assert.ok(await page.locator('#collections a[href="/b/en/shop/"]').isVisible(), 'phones get in from Collections')
  await page.close()
})

test('B presses ease in: each transition covers the scale its press changes (Tailwind v4 scales with the scale property)', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.goto(`${BASE}/b/en/shop/`)
  const props = (sel) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).transitionProperty)
  for (const sel of ['header a[href^="tel:"]', 'main a[href*="/shop/"] > div']) assert.match(await props(sel), /\bscale\b/, sel)
  await page.goto(`${BASE}/b/en/`)
  assert.match(await props('main a.gloss-gold'), /\bscale\b/, 'the shared gold button')
  await page.close()
})

test('B basket on this device: add from a frame page, the header counts, change or remove in the basket', async () => {
  const f = FRAMES.find((x) => x.slug === 'ray-ban-rb2140-901')
  const page = await browser.newPage({ viewport: DESKTOP })
  await page.goto(`${BASE}/b/en/shop/${f.slug}/`)
  const bag = page.locator('header a[href="/b/en/basket/"]')
  assert.equal(await bag.getAttribute('aria-label'), 'Basket')
  const add = page.getByRole('button', { name: 'Add to basket' })
  await add.click()
  await add.click() // this build has no database, so nothing caps it
  assert.equal(await bag.getAttribute('aria-label'), 'Basket: 2')
  await page.getByText('In your basket: 2').waitFor()
  await page.getByRole('link', { name: 'View basket' }).click()
  await page.waitForURL('**/b/en/basket/')
  assert.equal(await page.locator('h1').innerText(), 'Your basket')
  const line = page.getByRole('listitem').filter({ hasText: f.model })
  assert.equal(await line.locator('output').innerText(), '2')
  assert.ok((await page.locator('#total').innerText()).includes(`€${f.price * 2}`), 'total for two')
  await line.getByRole('button', { name: `Remove one: ${f.brand} ${f.model}` }).click()
  assert.equal(await line.locator('output').innerText(), '1')
  assert.equal(await bag.getAttribute('aria-label'), 'Basket: 1')
  assert.ok((await page.locator('#total').innerText()).includes(`€${f.price}`))
  assert.ok(await page.locator(`main a[href="${SHOP.phoneHref}"]`).isVisible(), 'until online payment opens, Call to reserve')
  await line.getByRole('button', { name: `Remove: ${f.brand} ${f.model}` }).click()
  await page.getByText('Your basket is empty.').waitFor()
  assert.equal(await bag.getAttribute('aria-label'), 'Basket')
  assert.equal(await page.getByRole('link', { name: 'See the frames' }).getAttribute('href'), '/b/en/shop/')
  await page.close()
})

test('B on phones: Add to basket stays at the bottom of a frame page; the header with the basket fits a 320px phone', async () => {
  const ctx = await browser.newContext({ ...require('playwright').devices['iPhone 14'] })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/b/el/shop/ray-ban-rb2140-901/`)
  const add = page.getByRole('button', { name: 'Προσθήκη στο καλάθι' })
  const b = await add.boundingBox()
  assert.ok(b && b.y + b.height <= page.viewportSize().height, 'on the first screen')
  await add.click()
  assert.equal(await page.locator('header a[href="/b/el/basket/"]').getAttribute('aria-label'), 'Καλάθι: 1')
  await ctx.close()
  const small = await browser.newPage({ viewport: { width: 320, height: 640 } })
  for (const l of ['en', 'el', 'ru']) {
    for (const p of ['', 'shop/', 'shop/ray-ban-rb2140-901/', 'basket/']) {
      await small.goto(`${BASE}/b/${l}/${p}`)
      const r = await small.evaluate(() => ({ over: document.documentElement.scrollWidth > innerWidth, h: document.querySelector('header').getBoundingClientRect().height }))
      assert.equal(r.over, false, `${l}/${p}: sideways scroll`)
      assert.ok(r.h < 80, `${l}/${p}: header on one row (${r.h}px)`)
      assert.ok(await small.locator(`header a[href="/b/${l}/basket/"]`).isVisible(), `${l}/${p}: basket in the header`)
    }
  }
  await small.close()
})

test('B on a 320px phone: the sale badge leaves the placeholder readable, details have room, Call to reserve fits one line, brands are one row', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } })
  const box = (l) => l.boundingBox()
  const overlap = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
  for (const l of ['en', 'el', 'ru']) {
    const t = getDict(l)
    await page.goto(`${BASE}/b/${l}/shop/`)
    const card = page.locator(`#frames a[href="/b/${l}/shop/${SALE}/"]`)
    assert.ok(!overlap(await box(card.getByText(t.shop.photoSoon)), await box(card.getByText(/^−\d+%$/))), `${l}: the sale badge covers nothing`)
    const brands = page.getByRole('group', { name: t.shop.filter })
    assert.ok((await box(brands)).height < 60, `${l}: the brands are one row`)
    assert.ok(await brands.evaluate((e) => e.scrollWidth > e.clientWidth), `${l}: that swipes sideways`)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${l}: the page itself doesn't`)
  }
  const first = page.locator('#frames li').first()
  assert.equal(await first.locator('h2 + p').evaluate((e) => getComputedStyle(e).webkitLineClamp), '2', 'a long colour stops at two lines on a card')
  assert.equal(await first.locator('h2').evaluate((e) => getComputedStyle(e).textWrapStyle), 'pretty', 'names wrap without leaving one letter alone')

  await page.goto(`${BASE}/b/el/shop/${SALE}/`)
  const [dl, dd] = [await box(page.locator('main dl')), await box(page.locator('main dl dd').first())]
  assert.ok(dd.width > dl.width * 0.55, `the colour gets most of the width (${Math.round(dd.width)} of ${Math.round(dl.width)}px)`)
  await page.evaluate((s) => localStorage.setItem('kyrillou-basket', JSON.stringify({ [s]: 1 })), SALE)
  for (const l of ['el', 'ru']) {
    for (const path of [`shop/${SALE}/`, 'basket/']) {
      await page.goto(`${BASE}/b/${l}/${path}`)
      const reserve = page.locator('main a[href^="tel:"]', { hasText: getDict(l).shop.reserve }).filter({ visible: true }).first()
      assert.ok((await box(reserve)).height < 56, `${l} ${path}: Call to reserve on one line`)
    }
  }
  await page.close()
})

test('B on phones: a swipe that reaches the end of the brand row stays in the row', async () => {
  const ctx = await browser.newContext({ ...require('playwright').devices['iPhone 14'] })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/b/en/shop/`)
  const brands = page.getByRole('group', { name: getDict('en').shop.filter })
  assert.ok(await brands.evaluate((e) => e.scrollWidth > e.clientWidth), 'the row swipes sideways on a phone')
  // Otherwise the swipe carries on into the page, and on Android one at the row's start can go Back.
  assert.equal(await brands.evaluate((e) => getComputedStyle(e).overscrollBehaviorX), 'contain')
  await ctx.close()
})

test('B on short screens (a phone turned sideways, 200% zoom): the bars stay in the page; held upright, they follow the screen', async () => {
  const side = await browser.newPage({ viewport: { width: 667, height: 375 } })
  await side.goto(`${BASE}/b/en/`)
  assert.ok((await side.locator('[data-action-bar]').boundingBox()).y >= 375, 'the Call / Directions bar is not on the first screen')
  assert.ok(await side.locator('#top a[href^="tel:"]').isVisible(), 'the opening has its own Call button instead')
  await side.goto(`${BASE}/b/en/shop/ray-ban-rb2140-901/`)
  assert.equal(await side.locator('[data-buy-bar]').isVisible(), false, 'no price bar over the photo')
  assert.ok(await side.getByRole('button', { name: 'Add to basket' }).isVisible(), 'Add to basket sits with the price')
  await side.close()
  const upright = await browser.newPage({ viewport: { width: 390, height: 844 } })
  for (const [url, bar] of [['/b/en/', '[data-action-bar]'], ['/b/en/shop/ray-ban-rb2140-901/', '[data-buy-bar]']]) {
    await upright.goto(BASE + url)
    const b = await upright.locator(bar).boundingBox()
    assert.ok(b && b.y + b.height <= 844, `${url}: the bar is on the first screen`)
  }
  await upright.close()
})

test('B opening hours on a Saturday afternoon: "opens on Monday" in each language\'s own words, the time kept with the word before it', async () => {
  for (const [lang, when, text] of [
    ['ru', '2026-12-19T13:00:00Z', 'Закрыто · откроется в понедельник в\u00a009:00'],
    ['el', '2026-12-19T13:00:00Z', 'Κλειστά · ανοίγει τη Δευτέρα στις\u00a009:00'],
    ['en', '2026-12-19T13:00:00Z', 'Closed · opens Monday at\u00a009:00'],
    ['en', '2026-12-14T08:00:00Z', 'Open now · closes at\u00a013:00'],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, timezoneId: 'Asia/Nicosia' })
    await ctx.clock.setFixedTime(new Date(when))
    const page = await ctx.newPage()
    await page.goto(`${BASE}/b/${lang}/`)
    const line = page.locator('[data-action-bar] [data-open-now]')
    await page.waitForFunction(() => /·/.test(document.querySelector('[data-action-bar] [data-open-now]').textContent))
    assert.equal(await line.textContent(), text)
    await ctx.close()
  }
})

test('B on a 320px phone: the phone number never splits, and Call and Directions in the bar keep to one line, in every language', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } })
  for (const lang of ['en', 'el', 'ru']) {
    await page.goto(`${BASE}/b/${lang}/`)
    const lines = await page.evaluate(() => {
      // How many lines a piece of text takes: its range has one rectangle per line.
      const count = (root, from, length) => {
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        for (let n; (n = walk.nextNode()); ) {
          const i = from === null ? 0 : n.data.indexOf(from)
          if (i < 0 || !n.data.trim()) continue
          const r = document.createRange()
          r.setStart(n, i); r.setEnd(n, length === null ? n.data.length : i + length)
          return new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size
        }
        return -1
      }
      const numbers = [...document.querySelectorAll('a[href^="tel:"]')].filter((a) => a.checkVisibility() && a.textContent.includes('+357')).map((a) => count(a, '+357', 14))
      const bar = [...document.querySelectorAll('[data-action-bar] div > a')].map((a) => count(a, null, null))
      return { numbers, bar }
    })
    assert.ok(lines.numbers.length >= 1, `${lang}: a phone number on the page`)
    assert.deepEqual(lines.numbers, lines.numbers.map(() => 1), `${lang}: phone numbers in one piece`)
    assert.deepEqual(lines.bar, [1, 1], `${lang}: Call and Directions on one line each`)
  }
  await page.close()
})

test('B: the legal pages in every language, with the shop\'s details, at 320px, linked from the footer', async () => {
  const titles = {
    en: ['Delivery and returns', 'Terms of sale', 'Privacy policy'],
    el: ['Αποστολή και επιστροφές', 'Όροι πώλησης', 'Πολιτική απορρήτου'],
    ru: ['Доставка и возврат', 'Условия продажи', 'Политика конфиденциальности'],
  }
  for (const l of ['en', 'el', 'ru']) {
    for (const [i, slug] of ['returns', 'terms', 'privacy'].entries()) {
      const p = `/b/${l}/${slug}/`
      const page = await browser.newPage({ viewport: { width: 320, height: 640 } })
      const r = await page.goto(BASE + p)
      assert.equal(r.status(), 200, p)
      assert.equal(await page.locator('html').getAttribute('lang'), l, p)
      assert.equal(await page.locator('h1').innerText(), titles[l][i], p)
      assert.equal(await page.title(), `${titles[l][i]} · Kyrillou Eyecare`, p)
      const contact = await page.locator('#legal-contact').innerText()
      for (const s of ['Kyrillou Eyecare', '24–28', '8046', 'CY10103800Q', '927600/6/4778']) assert.ok(contact.includes(s), `${p}: ${s}`)
      assert.equal(await page.locator(`#legal-contact a[href="${SHOP.phoneHref}"]`).count(), 1, `${p}: phone`)
      assert.equal(await page.locator('#legal-contact a[href="mailto:kirilloueyecare@gmail.com"]').count(), 1, `${p}: email`)
      const fit = await page.evaluate(() => ({
        cut: [...document.querySelectorAll('#legal-contact dd')].filter((d) => d.scrollWidth > d.clientWidth + 1).map((d) => d.textContent),
        emailLines: new Set([...document.querySelector('#legal-contact a[href^="mailto:"]').getClientRects()].map((r) => Math.round(r.top))).size,
      }))
      assert.deepEqual(fit.cut, [], `${p}: contact details cut off`)
      assert.ok(fit.emailLines <= 2, `${p}: the email breaks into ${fit.emailLines} lines`)
      assert.equal(await page.locator(`header a[hreflang="${l === 'en' ? 'ru' : 'en'}"]`).getAttribute('href'), `/b/${l === 'en' ? 'ru' : 'en'}/${slug}/`, `${p}: same page in another language`)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320), `${p}: no sideways scroll`)
      await page.close()
    }
  }
  const page = await browser.newPage()
  await page.goto(BASE + '/b/el/')
  for (const [i, slug] of ['returns', 'terms', 'privacy'].entries()) {
    assert.equal(await page.locator(`footer a[href="/b/el/${slug}/"]`).innerText(), titles.el[i], `footer: ${slug}`)
  }
  assert.equal(await page.locator('footer a[href="/b/el/withdraw/"]').innerText(), 'Υπαναχώρηση από τη σύμβαση εδώ', 'footer: the online withdrawal')
  await page.close()
})

test('B: "Withdraw from contract here" in every language: on the returns page, and its own page with the form, at 320px', async () => {
  const words = {
    en: ['Withdraw from contract here', 'Withdraw from contract'],
    el: ['Υπαναχώρηση από τη σύμβαση εδώ', 'Υπαναχώρηση από τη σύμβαση'],
    ru: ['Отказаться от договора здесь', 'Отказ от договора'],
  }
  for (const [l, [link, title]] of Object.entries(words)) {
    const page = await browser.newPage({ viewport: { width: 320, height: 640 } })
    await page.goto(`${BASE}/b/${l}/returns/`)
    assert.equal(await page.locator(`main a[href="/b/${l}/withdraw/"]`).innerText(), link, `${l}: the returns page links to it`)
    const r = await page.goto(`${BASE}/b/${l}/withdraw/`)
    assert.equal(r.status(), 200)
    assert.equal(await page.locator('h1').innerText(), title)
    assert.equal(await page.title(), `${title} · Kyrillou Eyecare`)
    assert.equal(await page.locator('main form input').count(), 3, `${l}: name, email and order`)
    assert.equal(await page.locator(`header a[hreflang="${l === 'en' ? 'ru' : 'en'}"]`).getAttribute('href'), `/b/${l === 'en' ? 'ru' : 'en'}/withdraw/`)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320), `${l}: no sideways scroll`)
    await page.close()
  }
})

test('B: on short screens the footer scrolls with the page, so its last line and the legal links can be reached', async () => {
  for (const [w, h, l] of [[320, 568, 'ru'], [360, 640, 'ru'], [844, 390, 'en'], [1280, 650, 'en']]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } })
    await page.goto(`${BASE}/b/${l}/terms/`)
    for (let i = 0; i < 2; i++) { // the page grows a little as fonts and the footer settle: scroll to the end once it has
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await page.waitForTimeout(300)
    }
    const bottom = await page.locator('footer nav').evaluate((n) => n.getBoundingClientRect().bottom)
    assert.ok(bottom <= h, `${w}x${h} ${l}: legal links end at ${Math.round(bottom)}px, below the screen`)
    await page.close()
  }
})

test('B: a missing page is in its language, with the header, a way back to the shop and the phone number, at 320px', async () => {
  for (const [p, l, h1] of [['/b/ru/no-such-page/', 'ru', 'Страница не найдена'], ['/b/en/shop/no-such-frame/', 'en', 'Page not found'], ['/b/el/basket/extra/', 'el', 'Η σελίδα δεν βρέθηκε']]) {
    const page = await browser.newPage({ viewport: { width: 320, height: 640 } })
    const r = await page.goto(BASE + p)
    assert.equal(r.status(), 404, p)
    await page.locator('h1').waitFor()
    assert.equal(await page.locator('html').getAttribute('lang'), l, p)
    assert.equal(await page.title(), `${h1} · Kyrillou Eyecare`, p)
    assert.equal(await page.locator('h1').innerText(), h1, p)
    assert.ok(await page.locator(`main a[href="/b/${l}/shop/"]`).isVisible(), `${p}: back to the shop`)
    assert.ok(await page.locator(`main a[href="${SHOP.phoneHref}"]`).isVisible(), `${p}: call`)
    assert.ok(await page.locator('header').isVisible(), `${p}: header`)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320), `${p}: no sideways scroll`)
    await page.close()
  }
})
