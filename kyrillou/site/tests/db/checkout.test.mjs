import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { as, startDb } from './pg.mjs'

// Phase 3 on a real Postgres: online checkout holds stock, Stripe's answer settles it, and nothing is counted twice.
// The checkout functions are the server's alone (it calls them with the secret key, as service_role).
const PORT = 54332
const STAFF = '00000000-0000-4000-8000-000000000001'
const CUSTOMER = '00000000-0000-4000-8000-000000000002'

let db
const one = async (sql, params) => (await db.admin.query(sql, params)).rows[0]
const frame = async (model, code) => one('select id, stock, price_eur::float as price from public.frames where model = $1 and color_code = $2', [model, code])
const setStock = (model, code, n) => db.admin.query('update public.frames set stock = $3 where model = $1 and color_code = $2', [model, code, n])
const server = async (fn, ...args) => (await as(db.admin, 'service_role', null, `select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(', ')}) as r`, args)).rows[0].r
const item = (brand, model, color_code, quantity = 1) => ({ brand, model, color_code, quantity })
const hold = (...items) => server('checkout_hold', JSON.stringify(items))
const salesOf = async (checkout) => (await db.admin.query('select status, stripe_session_id, frame_id, price_eur::float as price from public.sales where checkout_id = $1 order by created_at', [checkout])).rows

before(async () => {
  db = await startDb(PORT)
  await db.admin.query("insert into auth.users (id, email) values ($1, 'eleni@example.com'), ($2, 'someone@example.com')", [STAFF, CUSTOMER])
  await db.admin.query("insert into public.staff (user_id, name) values ($1, 'Eleni')", [STAFF])
})
after(async () => {
  await db?.stop()
})

test('only the server can hold, release, pay or expire a checkout, or claim a Stripe event', async () => {
  const calls = [
    ['checkout_hold($1)', [JSON.stringify([item('Ray-Ban', 'RB3025', '001/58')])]],
    ['release_stale_holds()', []],
    ['checkout_paid($1, $2)', ['00000000-0000-4000-8000-0000000000aa', 'cs_test_1']],
    ['checkout_expire($1, $2)', ['00000000-0000-4000-8000-0000000000aa', 'cs_test_1']],
    ['stripe_event_claim($1, $2)', ['evt_1', 'checkout.session.completed']],
    ['stripe_event_unclaim($1)', ['evt_1']],
  ]
  for (const [call, params] of calls)
    for (const [role, user] of [['anon', null], ['authenticated', CUSTOMER], ['authenticated', STAFF]])
      await assert.rejects(as(db.admin, role, user, `select public.${call}`, params), /permission denied/, `${role} ${user ?? ''}: ${call}`)
  await assert.rejects(as(db.admin, 'anon', null, 'select * from public.stripe_events'), /permission denied/)
})

test('opening checkout holds every piece of the basket at the database price, one pending sale per piece', async () => {
  await setStock('RB2140', '901', 2)
  const r = await hold(item('Ray-Ban', 'RB3025', '001/58'), item('Versace', 'VE2287', '1002/87'), item('Ray-Ban', 'RB2140', '901', 2))
  assert.match(r.checkout_id, /^[0-9a-f-]{36}$/)
  const byModel = Object.fromEntries(r.lines.map((l) => [l.model, l]))
  assert.deepEqual(Object.keys(byModel).sort(), ['RB2140', 'RB3025', 'VE2287'])
  assert.deepEqual([byModel.RB3025.quantity, byModel.RB3025.price_eur, byModel.RB3025.brand, byModel.RB3025.color_code], [1, 249, 'Ray-Ban', '001/58'])
  assert.deepEqual([byModel.VE2287.price_eur, byModel.RB2140.quantity], [244, 2])
  assert.equal(byModel.RB3025.model_name, 'Aviator Large Metal')
  const sales = await salesOf(r.checkout_id)
  assert.equal(sales.length, 4)
  assert.ok(sales.every((s) => s.status === 'pending' && s.stripe_session_id === null))
  for (const [model, code] of [['RB3025', '001/58'], ['VE2287', '1002/87'], ['RB2140', '901']]) assert.equal((await frame(model, code)).stock, 0, model)
  assert.equal((await one("select count(*)::int as n from public.sales where checkout_id = $1 and channel = 'online'", [r.checkout_id])).n, 4)
})

test('when a frame hasn\'t enough left, checkout names it with what is left, and holds nothing', async () => {
  await setStock('GG1278S', '001', 1)
  const before = (await one('select count(*)::int as n from public.sales')).n
  const r = await hold(item('Gucci', 'GG1278S', '001', 2), item('Ray-Ban', 'RB3025', '001/58'), item('Miu Miu', 'MU 34Z', '1AB5S0'))
  assert.equal(r.checkout_id, undefined)
  assert.deepEqual(r.short.map((s) => [s.model, s.color_code, s.left]).sort(), [['GG1278S', '001', 1], ['RB3025', '001/58', 0]])
  assert.equal((await frame('GG1278S', '001')).stock, 1)
  assert.equal((await one('select count(*)::int as n from public.sales')).n, before)
})

test('a frame that is no longer sold, or not on the list, counts as none left; a bad quantity or an empty basket is refused', async () => {
  await db.admin.query("update public.frames set active = false where model = 'RB4165' and color_code = '601/8G'")
  const r = await hold(item('Ray-Ban', 'RB4165', '601/8G'), item('Nobody', 'X1', '000'))
  assert.deepEqual(r.short.map((s) => [s.model, s.left]).sort(), [['RB4165', 0], ['X1', 0]])
  for (const q of [0, -1, null, 1.5]) await assert.rejects(hold(item('Ray-Ban', 'RB2140', '901', q)), /quantity/, String(q))
  await assert.rejects(server('checkout_hold', '[]'), /empty/)
})

test('eight simultaneous checkouts for the last of a frame hold it once', async () => {
  await setStock('RB3025', 'W3277', 1)
  const clients = await Promise.all(Array.from({ length: 8 }, () => db.connect()))
  try {
    const got = await Promise.all(clients.map((c) => as(c, 'service_role', null, 'select public.checkout_hold($1) as r', [JSON.stringify([item('Ray-Ban', 'RB3025', 'W3277')])])))
    assert.equal(got.filter((g) => g.rows[0].r.checkout_id).length, 1)
  } finally {
    await Promise.all(clients.map((c) => c.end()))
  }
  assert.equal((await frame('RB3025', 'W3277')).stock, 0)
})

test('expiring a checkout (Stripe closed it, or it could not be opened) puts its frames back once', async () => {
  await setStock('RB2140', '901', 3)
  const { checkout_id } = await hold(item('Ray-Ban', 'RB2140', '901', 2))
  assert.equal((await frame('RB2140', '901')).stock, 1)
  assert.equal(await server('checkout_expire', checkout_id, 'cs_test_expired'), 2)
  assert.equal(await server('checkout_expire', checkout_id, 'cs_test_expired'), 0)
  assert.equal((await frame('RB2140', '901')).stock, 3)
  assert.ok((await salesOf(checkout_id)).every((s) => s.status === 'expired' && s.stripe_session_id === 'cs_test_expired'))
})

test('paying a checkout marks it paid once; asked again it changes nothing and gives the same order', async () => {
  await setStock('RB2140', '901', 2)
  const { checkout_id } = await hold(item('Ray-Ban', 'RB2140', '901', 2), item('Versace', 'VE2275', '1000/80'))
  const first = await server('checkout_paid', checkout_id, 'cs_test_paid')
  assert.deepEqual(first.oversold, [])
  assert.deepEqual(first.lines.map((l) => [l.model, l.quantity]).sort(), [['RB2140', 2], ['VE2275', 1]])
  const again = await server('checkout_paid', checkout_id, 'cs_test_paid')
  assert.deepEqual(again, first)
  assert.ok((await salesOf(checkout_id)).every((s) => s.status === 'paid' && s.stripe_session_id === 'cs_test_paid'))
  assert.equal((await frame('RB2140', '901')).stock, 0)
  assert.equal(await server('checkout_expire', checkout_id, 'cs_test_paid'), 0, 'a paid order never goes back into stock')
  assert.deepEqual(await server('checkout_paid', '00000000-0000-4000-8000-0000000000ab', 'cs_test_nobody'), { lines: [], oversold: [] })
})

test('a payment that arrives after its hold was let go takes the frame again, or says it was oversold', async () => {
  await setStock('RB3016', 'W0366', 1)
  await setStock('RB2238', '901/71', 1)
  const a = await hold(item('Ray-Ban', 'RB3016', 'W0366'))
  const b = await hold(item('Ray-Ban', 'RB2238', '901/71'))
  await server('checkout_expire', a.checkout_id, 'cs_a')
  await server('checkout_expire', b.checkout_id, 'cs_b')
  await as(db.admin, 'authenticated', STAFF, 'select public.sell_in_store($1)', [(await frame('RB2238', '901/71')).id]) // the last one goes at the counter
  const paidA = await server('checkout_paid', a.checkout_id, 'cs_a')
  const paidB = await server('checkout_paid', b.checkout_id, 'cs_b')
  assert.deepEqual(paidA.oversold, [])
  assert.equal((await frame('RB3016', 'W0366')).stock, 0, 'taken again')
  assert.deepEqual(paidB.oversold.map((o) => [o.model, o.color_code]), [['RB2238', '901/71']])
  assert.equal((await frame('RB2238', '901/71')).stock, 0, 'never below 0')
  assert.ok([...await salesOf(a.checkout_id), ...await salesOf(b.checkout_id)].every((s) => s.status === 'paid'), 'paid all the same: the customer has paid')
})

test('stale holds go back into stock after 35 minutes, not before', async () => {
  await setStock('RB3447', '001/58', 0)
  await setStock('RB3547', '001/31', 0)
  const stale = (await frame('RB3447', '001/58')).id
  const fresh = (await frame('RB3547', '001/31')).id
  for (const [id, mins] of [[stale, 36], [fresh, 34]])
    await db.admin.query("insert into public.sales (frame_id, channel, price_eur, status, checkout_id, created_at) values ($1, 'online', 100, 'pending', gen_random_uuid(), now() - make_interval(mins => $2))", [id, mins])
  assert.equal(await server('release_stale_holds'), 1)
  assert.equal(await server('release_stale_holds'), 0)
  assert.equal((await frame('RB3447', '001/58')).stock, 1)
  assert.equal((await frame('RB3547', '001/31')).stock, 0)
  assert.equal((await one("select status from public.sales where frame_id = $1", [stale])).status, 'expired')
})

test('a Stripe event is claimed once; letting it go after a failure lets Stripe\'s retry through', async () => {
  assert.equal(await server('stripe_event_claim', 'evt_A', 'checkout.session.completed'), true)
  assert.equal(await server('stripe_event_claim', 'evt_A', 'checkout.session.completed'), false)
  await server('stripe_event_unclaim', 'evt_A')
  assert.equal(await server('stripe_event_claim', 'evt_A', 'checkout.session.completed'), true)
})

test('Mark refunded: staff mark a paid online sale refunded, once; the stock stays; nothing else can be', async () => {
  await setStock('RB2140', '901', 1)
  const { checkout_id } = await hold(item('Ray-Ban', 'RB2140', '901'))
  const sale = (await one('select id from public.sales where checkout_id = $1', [checkout_id])).id
  const refund = (who, id) => as(db.admin, 'authenticated', who, 'select public.mark_refunded($1) as r', [id]).then((r) => r.rows[0].r)
  assert.equal(await refund(STAFF, sale), false, 'not paid yet')
  await server('checkout_paid', checkout_id, 'cs_refund')
  await assert.rejects(refund(CUSTOMER, sale), /staff/)
  await assert.rejects(as(db.admin, 'anon', null, 'select public.mark_refunded($1)', [sale]), /permission denied/)
  assert.equal(await refund(STAFF, sale), true)
  assert.equal(await refund(STAFF, sale), false, 'once')
  assert.equal((await one('select status from public.sales where id = $1', [sale])).status, 'refunded')
  assert.equal((await frame('RB2140', '901')).stock, 0, 'the frame comes back with Add stock, not by itself')
  const store = await as(db.admin, 'authenticated', STAFF, 'select public.sell_in_store($1) as id', [(await frame('GG1802S', '005')).id])
  assert.equal(await refund(STAFF, store.rows[0].id), false, 'a store sale is cancelled, not refunded')
})
