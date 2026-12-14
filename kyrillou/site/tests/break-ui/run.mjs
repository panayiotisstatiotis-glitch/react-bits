// The break-ui check for site B's shop and the staff admin: the same pages on the demo data and on the worst realistic
// data (worst.mjs), screenshotted side by side. Dev only; nothing here is part of the site.
//   node tests/break-ui/run.mjs build          → out-worst/ (worst frame list) and out-empty/ (no frames), next to out-fixture/
//   node tests/break-ui/run.mjs shots <dir> [state…] → <dir>/<state>/<screen>.webp and <dir>/shots.json
// The data goes in where the real data does: the frame list the site is built from, the database (a test Postgres
// behind the test stand-in for Supabase's API), and the basket stored on the device.
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { startDb } from '../db/pg.mjs'
import { startFakeSupabase } from '../e2e/fake-supabase.mjs'
import { BASKET, FRAMES, INACTIVE, STAFF, STOCK, sales, slugOf } from './worst.mjs'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const [cmd, dir = 'break-ui-shots'] = process.argv.slice(2)
const tmp = mkdtempSync(path.join(tmpdir(), 'kyrillou-break-'))
const json = (name, value) => { const p = path.join(tmp, name); writeFileSync(p, JSON.stringify(value)); return p }

if (cmd === 'build') {
  execFileSync('node', ['scripts/build-fixture.mjs', json('worst.json', FRAMES), 'out-worst'], { stdio: 'inherit' })
  // An empty shop list cannot go through the sample-photo build, so the site is built on its own.
  const real = existsSync('out') ? 'out.real' : null
  if (real) { rmSync(real, { recursive: true, force: true }); renameSync('out', real) }
  try {
    execFileSync(path.join('node_modules', '.bin', 'next'), ['build'], { stdio: 'inherit', env: { ...process.env, FRAMES_DATA: json('empty.json', []), FRAME_PHOTOS: json('photos.json', {}), NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test-only' } })
    rmSync('out-empty', { recursive: true, force: true })
    renameSync('out', 'out-empty')
    console.log('empty build → out-empty/')
  } catch {
    console.log('EMPTY BUILD FAILED: the site cannot be built with no frames on the list')
    rmSync('out', { recursive: true, force: true })
  } finally {
    if (real) renameSync(real, 'out')
  }
}

if (cmd === 'shots') {
  const ELENI = { id: '00000000-0000-4000-8000-000000000001', email: 'eleni@example.com', password: 'demo-pass-1', name: 'Eleni' }
  const demoFrame = 'versace-ve2287-1002-87'
  // What each state puts in the database and the basket, and which frames its pages show.
  const STATES = {
    demo: { build: 'out-fixture', staff: [ELENI], basket: { [demoFrame]: 1, 'ray-ban-rb2140-901': 1 }, long: demoFrame, bare: 'gucci-gg1802s-005', search: 'Versace', sell: 'VE2287' },
    worst: { build: 'out-worst', staff: STAFF, basket: BASKET, long: slugOf(FRAMES[0]), bare: slugOf(FRAMES[1]), search: 'Dolce', sell: 'DG4467B' },
    empty: existsSync('out-empty') ? { build: 'out-empty', staff: [ELENI], basket: {} } : { build: 'out-fixture', staff: [ELENI], basket: {}, adminOnly: true },
    one: { build: 'out-fixture', staff: [ELENI], basket: { 'ray-ban-rb2140-901': 1 }, adminOnly: true, search: 'RB2140', sell: 'RB2140' },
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
  const browser = await chromium.launch()
  const only = process.argv.slice(4) // shots <dir> [state…]: just those
  for (const [name, state] of Object.entries(STATES)) {
    if (only.length && !only.includes(name)) continue
    const db = await startDb(54340)
    let api, apiDb, server
    try {
      await fill(db.admin, state)
      apiDb = await db.connect()
      api = await startFakeSupabase(54321, apiDb, Object.fromEntries(state.staff.map((s) => [s.email, s])))
      server = spawn('python3', ['-m', 'http.server', '4799', '-d', state.build, '-b', '127.0.0.1'], { stdio: 'ignore' })
      const BASE = 'http://127.0.0.1:4799'
      for (let i = 0; i < 50; i++) {
        try { const r = await fetch(`${BASE}/admin/`); await r.arrayBuffer(); if (r.ok) break } catch {} // read the body, or Node's fetch can trip on the closed socket
        await new Promise((r) => setTimeout(r, 100))
      }
      mkdirSync(path.join(dir, name), { recursive: true })
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
      await ctx.addInitScript((b) => { try { if (location.pathname.startsWith('/b/')) localStorage.setItem('kyrillou-basket', b) } catch {} }, JSON.stringify(state.basket))
      const page = await ctx.newPage()
      // The page is opened at the width it is shot at; `clip` shoots that much of the full page.
      const open = async (url, width, height) => { await page.setViewportSize({ width, height }); await page.goto(BASE + url); await page.waitForLoadState('networkidle') }
      const ready = async () => { await page.getByRole('searchbox').waitFor(); await page.waitForLoadState('networkidle') } // the admin's list, in any state
      const shot = async (screen, clip) => {
        await page.waitForTimeout(250)
        const { width } = page.viewportSize()
        const png = await page.screenshot({ fullPage: Boolean(clip), clip: clip ? { x: 0, y: 0, width, height: Math.min(clip, await page.evaluate(() => document.documentElement.scrollHeight)) } : undefined })
        await sharp(png).webp({ quality: 82 }).toFile(path.join(dir, name, `${screen}.webp`))
        shots.push({ state: name, screen })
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
      }

      const who = state.staff[0]
      await open('/admin/', 390, 844)
      await page.getByLabel('Email').fill(who.email)
      await page.getByLabel('Password').fill(who.password)
      await page.getByRole('button', { name: 'Sign in' }).click()
      await ready()
      await page.evaluate(() => localStorage.setItem('kyrillou-admin-lang', 'el'))
      await open('/admin/', 390, 844); await ready()
      await shot('admin-frames-phone-el', 2000)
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
    } finally {
      await apiDb?.end()
      api?.close()
      if (server) { server.kill(); await once(server, 'exit') } // the next state serves on the same port
      await db.stop()
    }
    console.log(`${name}: done`)
  }
  await browser.close()
  writeFileSync(path.join(dir, 'shots.json'), JSON.stringify(shots))
}
rmSync(tmp, { recursive: true, force: true })
