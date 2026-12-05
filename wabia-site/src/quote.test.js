/* eslint-env node */
import test from 'node:test';
import assert from 'node:assert/strict';
import { BUSINESS_TYPES, MUST_HAVES, planLabel, REQUIRED, validateQuote } from './quote.js';
import { handleQuote, POST } from '../api/quote.js';

const valid = {
  name: 'Andreas',
  email: 'andreas@example.com',
  businessType: BUSINESS_TYPES[0],
  area: 'Limassol',
  details: 'Plumber in Limassol. I need a simple site with a call button.'
};

const ENV = {
  RESEND_API_KEY: 'test-key',
  QUOTE_TO_EMAIL: 'inbox@example.com',
  QUOTE_FROM_EMAIL: 'Wabia <quotes@example.com>'
};
const realFetch = globalThis.fetch;

const request = body =>
  new Request('http://localhost/api/quote', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });

// A stand-in for the database: records what was saved and which saved requests were then emailed.
const fakeStore = ({ fail = false } = {}) => {
  const store = { saved: [], emailed: [] };
  store.save = async row => {
    if (fail) throw new Error('database down');
    store.saved.push(row);
    return store.saved.length;
  };
  store.markEmailed = async id => store.emailed.push(id);
  return store;
};
let store;
const post = body => handleQuote(request(body), { store });

test.beforeEach(() => {
  store = fakeStore();
});

test.afterEach(() => {
  globalThis.fetch = realFetch;
  for (const key of Object.keys(ENV)) delete process.env[key];
});

test('accepts a complete request', () => {
  assert.deepEqual(validateQuote(valid), {});
});

test('flags every missing or malformed required field', () => {
  assert.deepEqual(Object.keys(validateQuote(null)).sort(), [...REQUIRED].sort());
  const bad = validateQuote({
    name: '  ',
    email: 'andreas@',
    businessType: 'Spaceships',
    area: '   ',
    details: 'too short'
  });
  assert.deepEqual(Object.keys(bad).sort(), [...REQUIRED].sort());
  assert.match(bad.email, /valid email/);
  assert.match(bad.area, /where you/);
});

test('an email or a phone number is enough to reach them', () => {
  const phoneOnly = { ...valid, email: '', phone: '99 123456' };
  assert.deepEqual(validateQuote(phoneOnly), {});
  assert.match(validateQuote({ ...valid, email: '' }).email, /email or a phone number/);
  // Choosing email as the way to reach them needs an email address.
  assert.match(validateQuote({ ...phoneOnly, contact: 'Email' }).email, /email/);
});

test('any kind of business, anywhere, can ask', () => {
  for (const type of ['Shop or retail', 'Café, restaurant or food', 'Trades & home services', 'Other'])
    assert.deepEqual(validateQuote({ ...valid, businessType: type, area: 'Lisbon, Portugal' }), {});
  assert.ok(validateQuote({ ...valid, businessType: 'Spaceships' }).businessType);
  // Phone numbers from anywhere: the hint asks for the country code.
  assert.deepEqual(validateQuote({ ...valid, email: '', phone: '+44 7700 900123' }), {});
  assert.match(validateQuote({ ...valid, email: '', phone: '12' }).phone, /country code/);
});

test('online shop tiers can be chosen and are named in full', () => {
  for (const plan of ['shop-starter', 'shop-business', 'shop-pro'])
    assert.deepEqual(validateQuote({ ...valid, plan }), {});
  assert.equal(planLabel('shop-starter'), 'Shop Starter · from €1,199');
  assert.equal(planLabel('shop-business'), 'Shop Business · from €1,949');
  assert.equal(planLabel('shop-pro'), 'Shop Pro · from €2,959');
  // Website packages keep their prices.
  assert.match(planLabel('starter'), /€249$/);
  assert.match(planLabel('business'), /€459$/);
  assert.match(planLabel('pro'), /€889$/);
});

test('the plan is optional but must be one of ours', () => {
  assert.deepEqual(validateQuote({ ...valid, plan: '' }), {});
  assert.deepEqual(validateQuote({ ...valid, plan: 'pro' }), {});
  assert.ok(validateQuote({ ...valid, plan: 'gold' }).plan);
});

test('phone is needed only when they ask for a call or WhatsApp', () => {
  assert.deepEqual(validateQuote({ ...valid, contact: 'Email' }), {});
  assert.match(validateQuote({ ...valid, contact: 'WhatsApp' }).phone, /number/);
  assert.match(validateQuote({ ...valid, contact: 'Phone call', phone: '12' }).phone, /number/);
  assert.deepEqual(validateQuote({ ...valid, contact: 'WhatsApp', phone: '+357 99 123456' }), {});
});

test('optional fields can stay blank but are checked when filled', () => {
  const full = {
    ...valid,
    businessName: 'Andreas Plumbing',
    phone: '99 123456',
    contact: 'Phone call',
    area: 'Limassol and Paphos',
    website: 'andreasplumbing.com.cy',
    plan: 'business',
    features: [MUST_HAVES[0], MUST_HAVES[1]],
    timeline: 'Within a month'
  };
  assert.deepEqual(validateQuote(full), {});
  const bad = validateQuote({
    ...full,
    website: 'not a site',
    features: ['Rocket launcher'],
    timeline: 'Yesterday',
    contact: 'Fax'
  });
  assert.deepEqual(Object.keys(bad).sort(), ['contact', 'features', 'timeline', 'website']);
});

test('a filled spam trap is rejected and never sent', async () => {
  assert.ok(validateQuote({ ...valid, fax: 'buy now' }).fax);
  Object.assign(process.env, ENV);
  globalThis.fetch = () => assert.fail('must not send');
  assert.equal((await post({ ...valid, fax: 'buy now' })).status, 400);
  assert.deepEqual(store.saved, []);
});

test('server rejects bad input and never calls the email provider', async () => {
  Object.assign(process.env, ENV);
  globalThis.fetch = () => assert.fail('must not send');
  assert.equal((await post('not json')).status, 400);
  const res = await post({ ...valid, email: 'nope' });
  assert.equal(res.status, 400);
  assert.ok((await res.json()).errors.email);
  assert.deepEqual(store.saved, []);
});

test('every request is saved for good, then emailed, and marked as emailed', async () => {
  Object.assign(process.env, ENV);
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return new Response('{"id":"1"}', { status: 200 });
  };
  const full = {
    ...valid,
    businessName: 'Andreas Plumbing',
    phone: '99 123456',
    contact: 'WhatsApp',
    website: 'andreasplumbing.com.cy',
    plan: 'business',
    features: [MUST_HAVES[0], MUST_HAVES[1]],
    timeline: 'Within a month'
  };
  const res = await post(full);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.deepEqual(store.saved, [
    {
      name: 'Andreas',
      businessName: 'Andreas Plumbing',
      email: 'andreas@example.com',
      phone: '99 123456',
      contact: 'WhatsApp',
      businessType: BUSINESS_TYPES[0],
      area: 'Limassol',
      website: 'andreasplumbing.com.cy',
      plan: 'business',
      features: [MUST_HAVES[0], MUST_HAVES[1]],
      timeline: 'Within a month',
      details: valid.details
    }
  ]);
  assert.equal(calls.length, 1);
  assert.deepEqual(store.emailed, [1]);
  // Optional answers left blank are saved as empty, not as "undefined".
  await post(valid);
  assert.equal(store.saved[1].businessName, null);
  assert.deepEqual(store.saved[1].features, []);
});

test('a saved request still counts as received when the email fails', async () => {
  Object.assign(process.env, ENV);
  globalThis.fetch = async () => new Response('nope', { status: 500 });
  const res = await post(valid);
  assert.equal(res.status, 200);
  assert.equal(store.saved.length, 1);
  assert.deepEqual(store.emailed, []);
});

test('an emailed request still counts as received when the database fails', async () => {
  Object.assign(process.env, ENV);
  store = fakeStore({ fail: true });
  globalThis.fetch = async () => new Response('{"id":"1"}', { status: 200 });
  assert.equal((await post(valid)).status, 200);
});

test('no success unless at least one copy exists', async () => {
  // Neither set up.
  globalThis.fetch = () => assert.fail('must not send');
  let res = await handleQuote(request(valid), { store: null });
  assert.equal(res.status, 503);
  assert.notEqual((await res.json()).ok, true);
  // Both set up, both failing.
  Object.assign(process.env, ENV);
  store = fakeStore({ fail: true });
  globalThis.fetch = async () => {
    throw new Error('offline');
  };
  res = await post(valid);
  assert.equal(res.status, 502);
  assert.notEqual((await res.json()).ok, true);
});

test('the email carries every answer', async () => {
  Object.assign(process.env, ENV);
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return new Response('{"id":"1"}', { status: 200 });
  };
  const res = await post({ ...valid, plan: 'business' });
  assert.equal(res.status, 200);
  await post({ ...valid, plan: 'shop-pro' });
  assert.match(JSON.parse(calls[1].init.body).subject, /Shop Pro · from €2,959/);
  calls.splice(1);
  assert.equal(calls[0].init.headers.Authorization, 'Bearer test-key');
  const sent = JSON.parse(calls[0].init.body);
  assert.equal(sent.reply_to, valid.email);
  assert.equal(sent.to, ENV.QUOTE_TO_EMAIL);
  assert.match(sent.subject, /Business · €459/);
  assert.match(sent.text, /Plan: Website Business · €459/);

  // Phone only, no plan: nothing undefined in the email, and no empty reply-to.
  await post({ ...valid, email: '', phone: '99 123456' });
  const phoneOnly = JSON.parse(calls[1].init.body);
  assert.equal('reply_to' in phoneOnly, false);
  assert.doesNotMatch(phoneOnly.subject + phoneOnly.text, /undefined/);
  assert.match(phoneOnly.subject, /Limassol/);
  assert.match(phoneOnly.text, /Plan: —/);
});

test('POST uses the real database setting: without DATABASE_URL or email set up, no false success', async () => {
  delete process.env.DATABASE_URL;
  globalThis.fetch = () => assert.fail('must not send');
  const res = await POST(request(valid));
  assert.equal(res.status, 503);
});
