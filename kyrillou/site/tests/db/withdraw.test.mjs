import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { as, startDb } from './pg.mjs'

// Online withdrawals (the "Withdraw from contract here" form) on a real Postgres: the server records each statement
// with the time it arrived, staff can read them, nobody else can read or write them, and caps stop the form being
// used to send mass email.
const PORT = 54334
const STAFF = '00000000-0000-4000-8000-000000000001'
const CUSTOMER = '00000000-0000-4000-8000-000000000002'

let db
const submit = ({ locale = 'en', name = 'Maria Georgiou', email = 'maria@example.com', order = 'KE-1A2B3C4D', frames = '' } = {}) =>
  as(db.admin, 'service_role', null, 'select public.submit_withdrawal($1, $2, $3, $4, $5) as r', [locale, name, email, order, frames]).then((r) => r.rows[0].r)

before(async () => {
  db = await startDb(PORT)
  await db.admin.query("insert into auth.users (id, email) values ($1, 'eleni@example.com'), ($2, 'someone@example.com')", [STAFF, CUSTOMER])
  await db.admin.query("insert into public.staff (user_id, name) values ($1, 'Eleni')", [STAFF])
})
after(async () => {
  await db?.stop()
})

test('the server records a withdrawal and gets back its id and the time it arrived', async () => {
  const start = Date.now()
  const r = await submit({ locale: 'el', name: 'Μαρία Γεωργίου', email: 'Maria@Example.com', frames: 'Gucci GG1331S 001' })
  assert.match(r.id, /^[0-9a-f-]{36}$/)
  assert.ok(Math.abs(new Date(r.created_at).getTime() - start) < 60_000, r.created_at)
  const saved = (await db.admin.query('select locale, name, email, order_ref, frames from public.withdrawals where id = $1', [r.id])).rows[0]
  assert.deepEqual(saved, { locale: 'el', name: 'Μαρία Γεωργίου', email: 'Maria@Example.com', order_ref: 'KE-1A2B3C4D', frames: 'Gucci GG1331S 001' })
})

test('only the server can record a withdrawal; only staff can read them', async () => {
  for (const [role, user] of [['anon', null], ['authenticated', CUSTOMER], ['authenticated', STAFF]]) {
    await assert.rejects(as(db.admin, role, user, "select public.submit_withdrawal('en', 'X', 'x@example.com', 'KE-1', '')"), /permission denied/, `${role} ${user ?? ''}: submit`)
    await assert.rejects(as(db.admin, role, user, "insert into public.withdrawals (locale, name, email, order_ref) values ('en', 'X', 'x@example.com', 'KE-1')"), /permission denied/, `${role} ${user ?? ''}: insert`)
  }
  await assert.rejects(as(db.admin, 'anon', null, 'select * from public.withdrawals'), /permission denied/)
  assert.equal((await as(db.admin, 'authenticated', CUSTOMER, 'select * from public.withdrawals')).rows.length, 0)
  assert.ok((await as(db.admin, 'authenticated', STAFF, 'select * from public.withdrawals')).rows.length >= 1)
})

test('nonsense is refused: an unknown language, an empty name or order, an overlong field', async () => {
  for (const w of [{ locale: 'de' }, { name: '' }, { order: '' }, { email: 'x' }, { name: 'a'.repeat(201) }, { frames: 'a'.repeat(1001) }])
    await assert.rejects(submit(w), /violates check constraint/, JSON.stringify(w).slice(0, 40))
})

test('at most 3 a day from one email address (whatever its capitals), and 20 a day in all', async () => {
  await db.admin.query('delete from public.withdrawals')
  for (const email of ['maria@example.com', 'MARIA@example.com', 'Maria@Example.COM']) await submit({ email })
  await assert.rejects(submit({ email: 'maria@example.com' }), /too_many/)
  for (let i = 0; i < 17; i++) await submit({ email: `customer${i}@example.com` })
  await assert.rejects(submit({ email: 'someone.new@example.com' }), /too_many/)
  // a day later the slate is clean
  await db.admin.query("update public.withdrawals set created_at = created_at - interval '25 hours'")
  assert.ok((await submit({ email: 'maria@example.com' })).id)
})
