// Stand-ins for the parts of Stripe's and Resend's APIs the checkout uses, for the checkout tests only.
// Stripe: create, read and expire Checkout Sessions, kept in memory; `failNext` makes the next create answer with an error.
// Resend: every email sent is kept, with its headers; `failNext` makes the next send answer with an error.
import http from 'node:http'

// Stripe's form encoding (line_items[0][price_data][unit_amount]=24900) back into objects and arrays; values stay strings.
function decode(raw) {
  const out = {}
  for (const [key, value] of new URLSearchParams(raw)) {
    const path = key.replace(/\]/g, '').split('[')
    let o = out
    path.forEach((k, i) => {
      if (i === path.length - 1) o[k] = value
      else o = o[k] ??= /^\d+$/.test(path[i + 1]) ? [] : {}
    })
  }
  return out
}

const listen = (server, port) => new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))

/** Serves on 127.0.0.1:port; `key` is the secret key the website must use. */
export async function startFakeStripe(port, key) {
  const fake = { sessions: new Map(), failNext: 0 }
  let n = 0
  const server = http.createServer(async (req, res) => {
    const send = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
    if (req.headers.authorization !== `Bearer ${key}`) return send(401, { error: { type: 'invalid_request_error', message: 'Invalid API Key provided' } })
    let raw = ''
    for await (const chunk of req) raw += chunk
    const url = new URL(req.url, 'http://localhost')
    if (req.method === 'POST' && url.pathname === '/v1/checkout/sessions') {
      if (fake.failNext > 0) { fake.failNext--; return send(500, { error: { type: 'api_error', message: 'Stripe is having a moment' } }) }
      const params = decode(raw)
      const id = `cs_test_fake${++n}`
      const session = { ...params, id, object: 'checkout.session', client_secret: `${id}_secret_fake`, status: 'open', payment_status: 'unpaid', livemode: false }
      fake.sessions.set(id, session)
      return send(200, session)
    }
    const closing = /^\/v1\/checkout\/sessions\/(\w+)\/expire$/.exec(url.pathname)?.[1]
    if (req.method === 'POST' && closing) {
      const s = fake.sessions.get(closing)
      if (!s) return send(404, { error: { type: 'invalid_request_error', message: `No such checkout.session: '${closing}'` } })
      if (s.status !== 'open') return send(400, { error: { type: 'invalid_request_error', message: 'Only Checkout Sessions with a status in ["open"] can be expired.' } })
      s.status = 'expired'
      return send(200, s)
    }
    const id = /^\/v1\/checkout\/sessions\/([\w]+)$/.exec(url.pathname)?.[1]
    if (req.method === 'GET' && id) {
      const s = fake.sessions.get(id)
      if (!s) return send(404, { error: { type: 'invalid_request_error', message: `No such checkout.session: '${id}'` } })
      const items = s.line_items.map((li) => ({ object: 'item', description: li.price_data.product_data.name, quantity: +li.quantity, amount_total: +li.price_data.unit_amount * +li.quantity }))
      return send(200, url.searchParams.get('expand[0]') === 'line_items' ? { ...s, line_items: { object: 'list', data: items, has_more: false } } : s)
    }
    send(404, { error: { type: 'invalid_request_error', message: `fake Stripe has no ${req.method} ${url.pathname}` } })
  })
  await listen(server, port)
  fake.close = () => server.close()
  return fake
}

/** Serves on 127.0.0.1:port; `key` is the API key the website must use. */
export async function startFakeResend(port, key) {
  // answer(email) may return an error status for one email; a repeated idempotency key sends nothing again, as Resend does.
  const fake = { emails: [], failNext: 0, answer: null }
  const sent = new Map()
  const server = http.createServer(async (req, res) => {
    const send = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
    let raw = ''
    for await (const chunk of req) raw += chunk
    if (req.headers.authorization !== `Bearer ${key}`) return send(401, { name: 'missing_api_key', message: 'Missing API key' })
    if (req.method !== 'POST' || req.url !== '/emails') return send(404, { name: 'not_found', message: 'Not found' })
    if (fake.failNext > 0) { fake.failNext--; return send(500, { name: 'internal_server_error', message: 'Resend is having a moment' }) }
    const email = { ...JSON.parse(raw), idempotencyKey: req.headers['idempotency-key'] }
    const refused = fake.answer?.(email)
    if (refused) return send(refused, { name: 'validation_error', message: 'Refused by the test' })
    if (sent.has(email.idempotencyKey)) return send(200, sent.get(email.idempotencyKey))
    fake.emails.push(email)
    sent.set(email.idempotencyKey, { id: `email_${fake.emails.length}` })
    send(200, sent.get(email.idempotencyKey))
  })
  await listen(server, port)
  fake.close = () => server.close()
  return fake
}
