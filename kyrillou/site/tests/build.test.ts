import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { FRAMES } from '../src/content/frames.ts'

const read = (p: string) => readFileSync(new URL(`../out/${p}`, import.meta.url), 'utf8')

test('en page', () => assert.match(read('en/index.html'), /<html lang="en"/))
test('el page', () => {
  const html = read('el/index.html')
  assert.match(html, /<html lang="el"/)
  // The headline's words are separate spans (they come into focus in turn); its text is still the tagline.
  const h1 = html.match(/<h1[^>]*>(.*?)<\/h1>/s)?.[1].replace(/<[^>]+>/g, '').replace(/<!-- -->/g, '')
  assert.equal(h1, 'Δες τη διαφορά.')
})
test('ru pages, on both sites, with Latin names marked as English', () => {
  for (const page of ['ru/index.html', 'b/ru/index.html']) {
    const html = read(page)
    assert.match(html, /<html lang="ru"/, page)
    assert.match(html, /lang="en"[^>]*>(<span[^>]*><\/span>)?(<span[^>]*>)?Kyrillou Eyecare/, page)
  }
  const h1 = read('ru/index.html').match(/<h1[^>]*>(.*?)<\/h1>/s)?.[1].replace(/<[^>]+>/g, '').replace(/<!-- -->/g, '')
  assert.equal(h1, 'Увидьте разницу.')
})
test('the plain address opens site B, and the 404 page links there', () => {
  assert.match(read('index.html'), /http-equiv="refresh"[^>]*url=\/b\/en\//)
  assert.match(read('404.html'), /href="\/b\/en\/"/)
})
test('404 page exists', () => assert.ok(read('404.html').includes('Kyrillou Eyecare')))
test('site B has a shop page and a page for every frame, in every language', () => {
  for (const l of ['en', 'el', 'ru']) {
    assert.match(read(`b/${l}/shop/index.html`), new RegExp(`<html lang="${l}"`))
    const missing = FRAMES.filter((f) => !existsSync(new URL(`../out/b/${l}/shop/${f.slug}/index.html`, import.meta.url)))
    assert.deepEqual(missing.map((f) => f.slug), [], l)
  }
})
test('the staff admin page is built, kept out of search engines, and says when it is not connected yet', () => {
  const html = read('admin/index.html')
  assert.match(html, /<html lang="en"/)
  assert.match(html, /<meta name="robots" content="noindex, nofollow"/)
  assert.ok(html.includes('The admin panel is not connected to the database yet.'), 'a build without the Supabase settings')
  assert.match(read('robots.txt'), /Disallow: \/admin\//)
})
test('each frame page tells search engines what it is, its price and its availability', () => {
  const html = read('b/en/shop/versace-ve2287-1002-87/index.html')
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
test('the basket page is built in every language and kept out of search engines; every site B page links to it', () => {
  for (const l of ['en', 'el', 'ru']) {
    const html = read(`b/${l}/basket/index.html`)
    assert.match(html, new RegExp(`<html lang="${l}"`))
    assert.match(html, /<meta name="robots" content="noindex/)
    for (const page of [`b/${l}/index.html`, `b/${l}/shop/index.html`, `b/${l}/shop/versace-ve2287-1002-87/index.html`, `b/${l}/basket/index.html`])
      assert.ok(read(page).includes(`href="/b/${l}/basket/"`), `${page} links to the basket`)
  }
})
