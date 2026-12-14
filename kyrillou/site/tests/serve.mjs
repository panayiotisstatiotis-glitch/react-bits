// Runs a built copy of the site on 127.0.0.1 the way Vercel serves it: pages built ahead, API routes run per request.
// `npm run build` → .next; the test builds (scripts/build-fixture.mjs) → .next-fixture and the like, with their sample
// photos in <build>/sample-photos, served here at /photos/ (they never go near public/).
//   in a test: const site = await startSite({ dist: '.next-fixture', port: 4795, env }) … await site.stop()
//   by hand:   node tests/serve.mjs .next-fixture 4795
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SITE = fileURLToPath(new URL('..', import.meta.url))
const SELF = fileURLToPath(import.meta.url)
const TYPES = { '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.png': 'image/png' }

export async function startSite({ dist = '.next', port, env = {} }) {
  if (!existsSync(path.join(SITE, dist, 'BUILD_ID'))) throw new Error(`no build in ${dist}: run ${dist === '.next' ? 'npm run build' : 'npm run build:fixture'} first`)
  const child = spawn(process.execPath, [SELF, dist, String(port)], { cwd: SITE, env: { ...process.env, ...env }, stdio: ['ignore', 'ignore', 'inherit'] })
  const url = `http://127.0.0.1:${port}`
  for (let i = 0; ; i++) {
    try { const r = await fetch(`${url}/b/en/`); await r.arrayBuffer(); if (r.ok) break } catch {} // read the body, or Node's fetch can trip on the closed socket
    if (i > 200 || child.exitCode !== null) { child.kill(); throw new Error(`the site in ${dist} did not start`) }
    await new Promise((r) => setTimeout(r, 100))
  }
  return { url, stop: async () => { if (child.exitCode === null) { child.kill(); await once(child, 'exit') } } }
}

if (process.argv[1] === SELF) {
  const [dist, port] = process.argv.slice(2)
  process.env.NEXT_DIST_DIR = dist // next.config.ts reads it, so this serves that build
  const { default: next } = await import('next')
  const app = next({ dev: false, dir: SITE, hostname: '127.0.0.1', port: Number(port) })
  await app.prepare()
  const handle = app.getRequestHandler()
  const photos = path.join(SITE, dist, 'sample-photos')
  createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost')
    const file = pathname.startsWith('/photos/') && path.join(photos, decodeURIComponent(pathname.slice('/photos/'.length)))
    if (file && file.startsWith(photos + path.sep) && existsSync(file) && statSync(file).isFile()) {
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' })
      createReadStream(file).pipe(res)
    } else handle(req, res)
  }).listen(Number(port), '127.0.0.1')
}
