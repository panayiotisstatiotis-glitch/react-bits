// A stand-in for Supabase's web API, for the admin panel's and the shop's browser tests only: password sign-in, sign-out,
// GET /rest/v1/frames (the shop's live stock), and POST /rest/v1/rpc/<function>, which runs the real database function on the test Postgres as the signed-in user
// (or as anon), returning JSON the way PostgREST does. It covers only the calls the admin panel and the shop make.
import { createHmac, randomUUID } from 'node:crypto'
import http from 'node:http'
import { as } from '../db/pg.mjs'

const SECRET = 'test-only-jwt-secret'
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const mac = (s) => createHmac('sha256', SECRET).update(s).digest('base64url')
const sign = (claims) => { const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(claims)}`; return `${body}.${mac(body)}` }
const verify = (token) => {
  const [h, p, s] = (token ?? '').split('.')
  return s && mac(`${h}.${p}`) === s ? JSON.parse(Buffer.from(p, 'base64url')) : null
}

/** Serves on 127.0.0.1:port. `client` is a pg client on the test database; `accounts` maps email → { id, password }.
 *  A call with `secretKey` as its apikey runs as service_role, as the website's server does with the secret key. */
export function startFakeSupabase(port, client, accounts, { secretKey } = {}) {
  let queue = Promise.resolve() // one pg client, so each request's transaction waits for the last
  const serial = (fn) => { const p = queue.then(fn); queue = p.catch(() => {}); return p }

  const server = http.createServer(async (req, res) => {
    const send = (status, body) => {
      res.writeHead(status, { 'access-control-allow-origin': '*', 'content-type': 'application/json' })
      res.end(body === undefined ? '' : JSON.stringify(body))
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, POST, OPTIONS',
        'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '', // a * would not cover Authorization
      })
      return res.end()
    }
    let raw = ''
    for await (const chunk of req) raw += chunk
    const body = raw ? JSON.parse(raw) : {}
    const url = new URL(req.url, 'http://localhost')

    if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
      const a = accounts[body.email]
      if (!a || a.password !== body.password) return send(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
      const now = Math.floor(Date.now() / 1000)
      return send(200, {
        access_token: sign({ sub: a.id, role: 'authenticated', aud: 'authenticated', email: body.email, iat: now, exp: now + 3600, session_id: randomUUID() }),
        token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: randomUUID(),
        user: { id: a.id, aud: 'authenticated', role: 'authenticated', email: body.email, app_metadata: { provider: 'email' }, user_metadata: {}, created_at: new Date().toISOString() },
      })
    }
    if (url.pathname === '/auth/v1/logout') return send(204)

    // The shop's live stock: GET /rest/v1/frames?select=a,b,c, read as anon, so the database's rules decide which rows show.
    if (url.pathname === '/rest/v1/frames' && req.method === 'GET') {
      const cols = (url.searchParams.get('select') ?? '').split(',')
      if (!cols.every((c) => /^[a-z_]+$/.test(c))) return send(400, { message: 'fake Supabase reads plain columns only' })
      const sql = `select coalesce(json_agg(r), '[]') as v from (select ${cols.join(', ')} from public.frames) r`
      return send(200, (await serial(() => as(client, 'anon', null, sql))).rows[0].v)
    }
    const fn = /^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(url.pathname)?.[1]
    if (fn && req.method === 'POST') {
      const server = secretKey !== undefined && req.headers.apikey === secretKey
      const sub = server ? null : verify(req.headers.authorization?.replace(/^Bearer /, ''))?.sub ?? null
      const names = Object.keys(body).filter((k) => /^[a-z_]+$/.test(k))
      const call = `public.${fn}(${names.map((k, i) => `${k} => $${i + 1}`).join(', ')})`
      try {
        const value = await serial(async () => {
          const { rows } = await client.query("select bool_or(proretset) as many from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace", [fn])
          // Postgres's own JSON, as PostgREST sends: numbers stay numbers, times keep their offset; a table comes back as an array.
          const sql = rows[0].many ? `select coalesce(json_agg(r), '[]') as v from ${call} r` : `select to_json(${call}) as v`
          // a JSON argument (an array or object) goes in as JSON text, which Postgres reads into the jsonb parameter
          const args = names.map((k) => (body[k] !== null && typeof body[k] === 'object' ? JSON.stringify(body[k]) : body[k]))
          return (await as(client, server ? 'service_role' : sub ? 'authenticated' : 'anon', sub, sql, args)).rows[0].v
        })
        return send(200, value)
      } catch (e) {
        return send(e.code === '42501' ? (sub ? 403 : 401) : 400, { code: e.code, message: e.message, details: e.detail ?? null, hint: e.hint ?? null })
      }
    }
    send(404, { message: `fake Supabase has no ${req.method} ${url.pathname}` })
  })
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)))
}
