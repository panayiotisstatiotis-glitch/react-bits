import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { as, seedSql, startDb } from './pg.mjs'
import FRAMES from '../../src/content/frames.json' with { type: 'json' }

// The Phase 1 database on a real Postgres: who may do what, and the one rule that keeps stock right.
const PORT = 54329
const STAFF = '00000000-0000-4000-8000-000000000001' // Eleni, on the staff list
const CUSTOMER = '00000000-0000-4000-8000-000000000002' // an account that is not on the staff list

let db
const one = async (sql, params) => (await db.admin.query(sql, params)).rows[0]
const frameId = async (model, code) => (await one('select id from public.frames where model = $1 and color_code = $2', [model, code])).id
const stock = async (id) => (await one('select stock from public.frames where id = $1', [id])).stock
const asStaff = (sql, params) => as(db.admin, 'authenticated', STAFF, sql, params)
const asCustomer = (sql, params) => as(db.admin, 'authenticated', CUSTOMER, sql, params)

before(async () => {
  db = await startDb(PORT)
  await db.admin.query("insert into auth.users (id, email) values ($1, 'eleni@example.com'), ($2, 'someone@example.com')", [STAFF, CUSTOMER])
  // The line the shop runs once per employee, as given in the handover.
  await db.admin.query("insert into public.staff (user_id, name) select id, 'Eleni' from auth.users where email = 'eleni@example.com'")
})
after(async () => {
  await db?.stop()
})

test('the seed adds the 60 frames once, with sale prices rounded down to whole euros', async () => {
  const { rows } = await db.admin.query(
    'select brand, model, model_name, color_code, color_description, size, price_eur::float as price, compare_at_price_eur::float as was, stock, active, photo_urls from public.frames',
  )
  assert.equal(rows.length, 60)
  for (const f of FRAMES) {
    const r = rows.find((x) => x.brand === f.brand && x.model === f.model && x.color_code === f.color_code)
    assert.ok(r, `${f.brand} ${f.model} ${f.color_code}`)
    assert.deepEqual(
      [r.model_name, r.color_description, r.size, r.price, r.was, r.stock, r.active, r.photo_urls],
      [f.model_name || null, f.color_description || null, f.size, f.price_eur, f.compare_at_price_eur, f.stock, f.active, []],
    )
  }
  assert.deepEqual(rows.filter((r) => r.was).map((r) => r.price).sort(), [157, 157, 157, 223, 223, 244, 244, 297, 297])

  await db.admin.query(seedSql())
  assert.equal((await one('select count(*)::int as n from public.frames')).n, 60)
})

test('the public sees active frames only, and cannot change stock, read sales or sell', async () => {
  const id = await frameId('RB2140', '901')
  await db.admin.query('update public.frames set active = false where id = $1', [id])
  try {
    assert.equal((await as(db.admin, 'anon', null, 'select count(*)::int as n from public.frames')).rows[0].n, 59)
    await assert.rejects(as(db.admin, 'anon', null, 'update public.frames set stock = 5'), /permission denied/)
    await assert.rejects(as(db.admin, 'anon', null, 'select * from public.sales'), /permission denied/)
    for (const fn of ['sell_in_store($1)', 'add_stock($1, 1)', 'cancel_sale($1)', 'admin_sales()', 'admin_frames()']) {
      await assert.rejects(as(db.admin, 'anon', null, `select * from public.${fn}`, fn.includes('$1') ? [id] : []), /permission denied/, fn)
    }
    assert.equal(await stock(id), 1)
  } finally {
    await db.admin.query('update public.frames set active = true where id = $1', [id])
  }
})

test('an account that is not on the staff list can do nothing', async () => {
  const id = await frameId('RB3025', '001/58')
  for (const [sql, params] of [
    ['select public.sell_in_store($1)', [id]],
    ['select public.add_stock($1, 1)', [id]],
    ['select public.cancel_sale($1)', [STAFF]],
  ]) {
    await assert.rejects(asCustomer(sql, params), /Not on the staff list/, sql)
  }
  await assert.rejects(asCustomer('update public.frames set stock = 5 where id = $1', [id]), /permission denied/)
  await assert.rejects(asCustomer('insert into public.staff (user_id, name) values ($1, $2)', [CUSTOMER, 'Me']), /permission denied/)
  assert.equal((await asCustomer('select public.staff_name() as n')).rows[0].n, null)
  assert.equal(await stock(id), 1)
})

test('Sold in store takes one and logs the sale; with none left it says so and changes nothing', async () => {
  const id = await frameId('RB3025', '001/58')
  const sale = (await asStaff('select public.sell_in_store($1) as id', [id])).rows[0].id
  assert.ok(sale)
  assert.equal(await stock(id), 0)
  const row = await one('select frame_id, channel, status, price_eur::float as price, staff_user_id from public.sales where id = $1', [sale])
  assert.deepEqual(row, { frame_id: id, channel: 'store', status: 'store', price: 249, staff_user_id: STAFF })

  assert.equal((await asStaff('select public.sell_in_store($1) as id', [id])).rows[0].id, null)
  assert.equal(await stock(id), 0)
  assert.equal((await one('select count(*)::int as n from public.sales where frame_id = $1', [id])).n, 1)
  assert.equal((await asStaff('select public.staff_name() as n')).rows[0].n, 'Eleni')
})

test('Cancel sale puts the frame back once, and only for a store sale', async () => {
  const id = await frameId('RB3025', '001/58')
  const sale = (await one("select id from public.sales where frame_id = $1 and status = 'store'", [id])).id
  assert.equal((await asStaff('select public.cancel_sale($1) as ok', [sale])).rows[0].ok, true)
  assert.equal(await stock(id), 1)
  assert.equal((await one('select status from public.sales where id = $1', [sale])).status, 'cancelled')
  assert.equal((await asStaff('select public.cancel_sale($1) as ok', [sale])).rows[0].ok, false)
  assert.equal(await stock(id), 1)

  const online = (await one("insert into public.sales (frame_id, channel, price_eur, status) values ($1, 'online', 249, 'paid') returning id", [id])).id
  assert.equal((await asStaff('select public.cancel_sale($1) as ok', [online])).rows[0].ok, false)
  assert.equal(await stock(id), 1)
  await db.admin.query('delete from public.sales where id = $1', [online])
})

test('Add stock adds 1 to 100 and refuses anything else', async () => {
  const id = await frameId('RB3025', '004/86')
  assert.equal((await asStaff('select public.add_stock($1, 2) as stock', [id])).rows[0].stock, 3)
  assert.equal(await stock(id), 3)
  for (const n of [0, -1, 101]) await assert.rejects(asStaff('select public.add_stock($1, $2)', [id, n]), /1 to 100/, String(n))
  assert.equal(await stock(id), 3)
  await db.admin.query('update public.frames set stock = 1 where id = $1', [id])
})

test('eight simultaneous sales of the last frame give exactly one sale', async () => {
  const id = await frameId('RB3025', 'W3277')
  const clients = await Promise.all(Array.from({ length: 8 }, () => db.connect()))
  try {
    const got = await Promise.all(clients.map((c) => as(c, 'authenticated', STAFF, 'select public.sell_in_store($1) as id', [id])))
    assert.equal(got.map((r) => r.rows[0].id).filter(Boolean).length, 1)
  } finally {
    await Promise.all(clients.map((c) => c.end()))
  }
  assert.equal(await stock(id), 0)
  assert.equal((await one("select count(*)::int as n from public.sales where frame_id = $1 and status = 'store'", [id])).n, 1)
})

test('stock can never go below 0, whoever writes it', async () => {
  const id = await frameId('RB3025', 'W3277')
  await assert.rejects(db.admin.query('update public.frames set stock = stock - 1 where id = $1', [id]), /check constraint/)
})

test('the sales log lists every sale newest first, with who logged it, by channel', async () => {
  const id = await frameId('RB3025', 'L2823')
  await db.admin.query(
    "insert into public.sales (frame_id, channel, price_eur, status, created_at) values ($1, 'online', 199, 'paid', now() + interval '1 minute')",
    [id],
  )
  const all = (await asStaff('select * from public.admin_sales()')).rows
  assert.ok(all.length >= 3)
  assert.deepEqual(all.map((s) => +s.created_at), all.map((s) => +s.created_at).sort((a, b) => b - a))
  assert.deepEqual([all[0].channel, all[0].model, all[0].color_code, all[0].staff_name], ['online', 'RB3025', 'L2823', null])
  assert.ok(all.some((s) => s.channel === 'store' && s.staff_name === 'Eleni'))

  const online = (await asStaff('select * from public.admin_sales($1)', ['online'])).rows
  const store = (await asStaff('select * from public.admin_sales($1)', ['store'])).rows
  assert.ok(online.length && online.every((s) => s.channel === 'online'))
  assert.ok(store.length && store.every((s) => s.channel === 'store'))
  assert.equal(online.length + store.length, all.length)
})

test('the sales log says which paid sales were paid after their hold ran out, with no frame left', async () => {
  const id = await frameId('RB3025', 'L2823')
  await db.admin.query(
    "insert into public.sales (frame_id, channel, price_eur, status, oversold, created_at) values ($1, 'online', 199, 'paid', true, now() + interval '2 minutes')",
    [id],
  )
  const all = (await asStaff('select * from public.admin_sales()')).rows
  assert.equal(all[0].oversold, true)
  assert.ok(all.slice(1).every((s) => s.oversold === false))
})

test('a signed-in customer reads only their own orders', async () => {
  const id = await frameId('RB3025', 'L2823')
  await db.admin.query("insert into public.sales (frame_id, channel, price_eur, status, customer_user_id) values ($1, 'online', 199, 'paid', $2)", [id, CUSTOMER])
  const mine = (await asCustomer('select customer_user_id from public.sales')).rows
  assert.equal(mine.length, 1)
  assert.equal(mine[0].customer_user_id, CUSTOMER)
})

test('a frame held in an open online checkout shows how many and when the hold ends', async () => {
  const id = await frameId('VE2287', '1002/87')
  const created = (await one(
    "insert into public.sales (frame_id, channel, price_eur, status, created_at) values ($1, 'online', 244, 'pending', now() - interval '10 minutes') returning created_at",
    [id],
  )).created_at
  const frames = (await asStaff('select * from public.admin_frames()')).rows
  assert.equal(frames.length, 60)
  const held = frames.find((f) => f.id === id)
  assert.equal(held.held, 1)
  assert.equal(+held.held_until, +created + 30 * 60 * 1000)
  assert.ok(frames.filter((f) => f.id !== id).every((f) => f.held === 0 && f.held_until === null))
})
