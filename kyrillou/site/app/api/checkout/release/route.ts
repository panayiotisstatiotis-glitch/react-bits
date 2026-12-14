// POST /api/checkout/release/ { session: 'cs_…' } — when a customer comes back to the basket from checkout, their open
// checkout is let go, so the basket shows the frames as they are and they can check out again.
import { NextResponse } from 'next/server'
import { serverDb, stripeClient } from '../../../../src/server/clients.ts'
import { releaseCheckout, SESSION_ID } from '../../../../src/server/release.ts'

export async function POST(req: Request) {
  const db = serverDb()
  const stripe = stripeClient()
  if (!db || !stripe) return NextResponse.json({ error: 'Online payment is not set up yet' }, { status: 503 })
  const { session } = (await req.json().catch(() => null)) ?? {}
  if (typeof session !== 'string' || !SESSION_ID.test(session)) return NextResponse.json({ error: 'Not a checkout' }, { status: 400 })
  await releaseCheckout(stripe, db, session)
  return NextResponse.json({ ok: true })
}
