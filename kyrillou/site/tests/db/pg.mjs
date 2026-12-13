// A throwaway Postgres 16 set up like a Supabase database: the stub, then every migration, then the seed.
import { execFileSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import pg from 'pg'

const BIN = '/usr/lib/postgresql/16/bin'
const file = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')
// initdb refuses to run as root, so a root shell (this container) runs the server as the postgres user.
const run = (cmd, args) =>
  process.getuid?.() === 0 ? execFileSync('runuser', ['-u', 'postgres', '--', cmd, ...args], { stdio: 'pipe' }) : execFileSync(cmd, args, { stdio: 'pipe' })

export const seedSql = () => file('supabase/seed.sql')

export async function startDb(port) {
  const dir = mkdtempSync(join(tmpdir(), 'kyr-db-'))
  chmodSync(dir, 0o777)
  const data = join(dir, 'data')
  run(`${BIN}/initdb`, ['-D', data, '-U', 'postgres', '--auth=trust', '-E', 'UTF8', '--no-sync'])
  run(`${BIN}/pg_ctl`, ['-D', data, '-l', join(dir, 'log'), '-w', '-o', `-p ${port} -k ${dir} -c listen_addresses=127.0.0.1 -c fsync=off`, 'start'])
  const connect = async () => {
    const c = new pg.Client({ host: '127.0.0.1', port, user: 'postgres', database: 'postgres' })
    await c.connect()
    return c
  }
  let admin
  const stop = async () => {
    await admin?.end().catch(() => {})
    try { run(`${BIN}/pg_ctl`, ['-D', data, '-m', 'immediate', 'stop']) } catch {}
    rmSync(dir, { recursive: true, force: true })
  }
  try {
    admin = await connect()
    await admin.query(file('tests/db/supabase-stub.sql'))
    for (const m of readdirSync(new URL('../../supabase/migrations/', import.meta.url)).sort()) await admin.query(file(`supabase/migrations/${m}`))
    await admin.query(seedSql())
  } catch (e) {
    await stop() // an open connection or a running server would keep the test process alive
    throw e
  }
  return { admin, connect, stop }
}

/** Runs one statement the way the Supabase API does: as `anon`, or as `authenticated` with the user's id as the token's subject. */
export async function as(client, role, userId, text, params = []) {
  await client.query('begin')
  try {
    await client.query("select set_config('role', $1, true), set_config('request.jwt.claims', $2, true)", [role, JSON.stringify(userId ? { sub: userId, role } : { role })])
    const r = await client.query(text, params)
    await client.query('commit')
    return r
  } catch (e) {
    await client.query('rollback')
    throw e
  }
}
