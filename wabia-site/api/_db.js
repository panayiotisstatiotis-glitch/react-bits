/* eslint-env node */
import { neon } from '@neondatabase/serverless';

// Every quote request, kept for good in Postgres (Neon). The underscore keeps Vercel from serving this file as a route.
// The table is created on first use, so a fresh database needs no setup step.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS quote_requests (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    received_at   timestamptz NOT NULL DEFAULT now(),
    name          text NOT NULL,
    business_name text,
    email         text,
    phone         text,
    contact       text,
    business_type text NOT NULL,
    area          text NOT NULL,
    website       text,
    plan          text,
    features      text[] NOT NULL DEFAULT '{}',
    timeline      text,
    details       text NOT NULL,
    emailed_at    timestamptz
  )`;

// Returns null when no database is set up (DATABASE_URL is added by Vercel's Neon integration).
export function quoteStore(url = process.env.DATABASE_URL) {
  if (!url) return null;
  const sql = neon(url);
  let ready = null;
  const table = () => (ready ??= sql.query(SCHEMA).catch(error => ((ready = null), Promise.reject(error))));
  return {
    // Saves one validated request; returns its id.
    async save(q) {
      await table();
      const [row] = await sql`
        INSERT INTO quote_requests
          (name, business_name, email, phone, contact, business_type, area, website, plan, features, timeline, details)
        VALUES
          (${q.name}, ${q.businessName}, ${q.email}, ${q.phone}, ${q.contact}, ${q.businessType}, ${q.area},
           ${q.website}, ${q.plan}, ${q.features}, ${q.timeline}, ${q.details})
        RETURNING id`;
      return row.id;
    },
    async markEmailed(id) {
      await sql`UPDATE quote_requests SET emailed_at = now() WHERE id = ${id}`;
    }
  };
}
