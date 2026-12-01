import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (p: string) => readFileSync(new URL(`../out/${p}`, import.meta.url), 'utf8')

test('en page', () => assert.match(read('en/index.html'), /<html lang="en"/))
test('el page', () => {
  const html = read('el/index.html')
  assert.match(html, /<html lang="el"/)
  assert.ok(html.includes('Δες τη διαφορά.'))
})
test('root redirects to /en', () => assert.match(read('index.html'), /http-equiv="refresh"[^>]*\/en\//))
test('404 page exists', () => assert.ok(read('404.html').includes('Kyrillou Eyecare')))
