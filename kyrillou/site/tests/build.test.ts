import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { FRAMES } from '../src/content/frames.ts'
import { startSite } from './serve.mjs'

// The real build (npm run build → .next), served the way Vercel serves it; pages are asked for by their address.
let site: { url: string; stop: () => Promise<void> }
before(async () => { site = await startSite({ dist: '.next', port: 4791 }) })
after(() => site?.stop())
const get = async (p: string) => { const r = await fetch(`${site.url}/${p}`); return { status: r.status, text: await r.text() } }
const read = async (p: string) => { const r = await get(p); assert.equal(r.status, 200, p); return r.text }

test('en page', async () => assert.match(await read('en/'), /<html lang="en"/))
test('el page', async () => {
  const html = await read('el/')
  assert.match(html, /<html lang="el"/)
  // The headline's words are separate spans (they come into focus in turn); its text is still the tagline.
  const h1 = html.match(/<h1[^>]*>(.*?)<\/h1>/s)?.[1].replace(/<[^>]+>/g, '').replace(/<!-- -->/g, '')
  assert.equal(h1, 'Δες τη διαφορά.')
})
test('ru pages, on both sites, with Latin names marked as English', async () => {
  for (const page of ['ru/', 'b/ru/']) {
    const html = await read(page)
    assert.match(html, /<html lang="ru"/, page)
    assert.match(html, /lang="en"[^>]*>(<span[^>]*><\/span>)?(<span[^>]*>)?Kyrillou Eyecare/, page)
  }
  const h1 = (await read('ru/')).match(/<h1[^>]*>(.*?)<\/h1>/s)?.[1].replace(/<[^>]+>/g, '').replace(/<!-- -->/g, '')
  assert.equal(h1, 'Увидьте разницу.')
})
test('the plain address sends visitors and Google on to site B for good, and the 404 page links there', async () => {
  const r = await fetch(`${site.url}/`, { redirect: 'manual' })
  assert.equal(r.status, 308, 'a lasting redirect, which Google treats as the page having moved')
  assert.equal(new URL(r.headers.get('location') ?? '', site.url).pathname, '/b/en/')
  assert.match((await get('no-such-page/')).text, /href="\/b\/en\/"/)
})
test('404 page exists, for an unknown address, language or frame', async () => {
  for (const p of ['no-such-page/', 'de/', 'b/de/', 'b/en/shop/no-such-frame/']) {
    const r = await get(p)
    assert.equal(r.status, 404, p)
    assert.ok(r.text.includes('Kyrillou Eyecare'), p)
  }
})
test('the plain 404 page has a title and room at the sides', async () => {
  const html = (await get('no-such-page/')).text
  assert.match(html, /<title>Page not found · Kyrillou Eyecare<\/title>/)
  assert.match(html, /<main[^>]*style="[^"]*padding/)
})
test('site B has a shop page and a page for every frame, in every language', async () => {
  for (const l of ['en', 'el', 'ru']) {
    assert.match(await read(`b/${l}/shop/`), new RegExp(`<html lang="${l}"`))
    const status = await Promise.all(FRAMES.map(async (f) => (await get(`b/${l}/shop/${f.slug}/`)).status))
    const missing = FRAMES.filter((_, i) => status[i] !== 200)
    assert.deepEqual(missing.map((f) => f.slug), [], l)
  }
})
test('the staff admin page is built, kept out of search engines, and says when it is not connected yet', async () => {
  const html = await read('admin/')
  assert.match(html, /<html lang="en"/)
  assert.match(html, /<meta name="robots" content="noindex, nofollow"/)
  assert.ok(html.includes('The admin panel is not connected to the database yet.'), 'a build without the Supabase settings')
  assert.match(await read('robots.txt'), /Disallow: \/admin\//)
})
test('each frame page tells search engines what it is, its price and its availability', async () => {
  const html = await read('b/en/shop/versace-ve2287-1002-87/')
  const lds = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]))
  const p = lds.find((o) => o['@type'] === 'Product')
  assert.ok(p, 'a Product')
  assert.equal(p.name, 'Versace VE2287')
  assert.equal(p.brand.name, 'Versace')
  assert.equal(p.offers.price, 244)
  assert.equal(p.offers.priceCurrency, 'EUR')
  assert.equal(p.offers.availability, 'https://schema.org/InStock')
  assert.match(p.offers.url, /\/b\/en\/shop\/versace-ve2287-1002-87\/$/)
})
test('the basket page is built in every language and kept out of search engines; every site B page links to it', async () => {
  for (const l of ['en', 'el', 'ru']) {
    const html = await read(`b/${l}/basket/`)
    assert.match(html, new RegExp(`<html lang="${l}"`))
    assert.match(html, /<meta name="robots" content="noindex/)
    for (const page of [`b/${l}/`, `b/${l}/shop/`, `b/${l}/shop/versace-ve2287-1002-87/`, `b/${l}/basket/`])
      assert.ok((await read(page)).includes(`href="/b/${l}/basket/"`), `${page} links to the basket`)
  }
})
