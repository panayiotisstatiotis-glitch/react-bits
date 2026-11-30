/* eslint-env node */
import { planLabel, validateQuote } from '../src/quote.js';

import { quoteStore } from './_db.js';

// POST /api/quote — a Vercel Function (Node.js runtime).
// Each valid request is saved to the database for good, then emailed to Wabia. Keys and the database address are
// read from server environment variables here and never reach browser code.
export const POST = request => handleQuote(request);

// store: the database (null when not set up); env: where the email settings come from. Both swappable in tests.
export async function handleQuote(request, { store = quoteStore(), env = process.env } = {}) {
  let data;
  try {
    data = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }

  // Never trust the browser's validation: check again on the server.
  const errors = validateQuote(data);
  if (Object.keys(errors).length) return Response.json({ errors }, { status: 400 });

  const text = value => value?.trim() || null;
  const quote = {
    name: data.name.trim(),
    businessName: text(data.businessName),
    email: text(data.email),
    phone: text(data.phone),
    contact: text(data.contact),
    businessType: data.businessType,
    area: data.area.trim(),
    website: text(data.website),
    plan: text(data.plan),
    features: data.features ?? [],
    timeline: text(data.timeline),
    details: data.details.trim()
  };

  const email = emailSender(env);
  if (!store && !email) {
    console.error('Quote form: set DATABASE_URL and/or RESEND_API_KEY, QUOTE_TO_EMAIL and QUOTE_FROM_EMAIL.');
    return Response.json({ error: 'Quote requests are not set up yet.' }, { status: 503 });
  }

  // Save first, so a request is kept even if the email fails; then email it.
  const id = store
    ? await store.save(quote).catch(error => (console.error('Quote form: could not save', error), null))
    : null;
  const emailed = email ? await email(quote) : false;
  if (id !== null && emailed)
    await store.markEmailed(id).catch(error => console.error('Quote form: could not mark as emailed', error));

  // Received once at least one copy exists: in the database or in the inbox.
  if (id === null && !emailed) return Response.json({ error: 'Could not send right now.' }, { status: 502 });
  if (!emailed) console.error(`Quote form: request ${id} saved but not emailed.`);
  if (id === null) console.error('Quote form: request emailed but NOT saved to the database.');
  return Response.json({ ok: true });
}

// Emails a request through Resend; null when email isn't set up. The function resolves true once Resend accepts it.
function emailSender({ RESEND_API_KEY, QUOTE_TO_EMAIL, QUOTE_FROM_EMAIL }) {
  if (!RESEND_API_KEY || !QUOTE_TO_EMAIL || !QUOTE_FROM_EMAIL) return null;
  return async q => {
    const plan = q.plan ? planLabel(q.plan) : '';
    const line = (label, value) => `${label}: ${(Array.isArray(value) ? value.join(', ') : value) || '—'}`;
    const summary = [
      line('Name', q.name),
      line('Business', q.businessName),
      line('Email', q.email),
      line('Phone', q.phone),
      line('Best way to reach', q.contact),
      line('Type of business', q.businessType),
      line('Area', q.area),
      line('Current website', q.website),
      line('Plan', plan),
      line('Must-haves', q.features),
      line('Wanted live', q.timeline)
    ].join('\n');
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: QUOTE_FROM_EMAIL,
        to: QUOTE_TO_EMAIL,
        ...(q.email && { reply_to: q.email }),
        subject: `Quote request: ${q.name} — ${q.businessType}, ${q.area}${plan ? ` (${plan})` : ''}`.replace(
          /[\r\n]+/g,
          ' '
        ),
        text: `${summary}\n\n${q.details}`
      }),
      signal: AbortSignal.timeout(10000)
    }).catch(() => null);
    if (!response?.ok)
      console.error('Quote form: email provider error', response?.status, await response?.text().catch(() => ''));
    return !!response?.ok;
  };
}
