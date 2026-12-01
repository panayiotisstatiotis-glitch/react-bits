import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
// @ts-expect-error plain .mjs script, no types
import { lensMask, optimizePortrait, optimizeVideo, PORTRAIT_WIDTHS } from '../scripts/optimize-assets.mjs'

const tmp = mkdtempSync(join(tmpdir(), 'optimize-'))
test.after(() => rmSync(tmp, { recursive: true, force: true }))

test('lens mask: big light patch is glass, a small one (rivet) and the gold frame are not', async () => {
  const N = 512
  const rgb = Buffer.alloc(N * N * 3)
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const lens = (x - 150) ** 2 + (y - 256) ** 2 < 100 ** 2
      const rivet = (x - 400) ** 2 + (y - 100) ** 2 < 8 ** 2
      rgb.set(lens || rivet ? [225, 222, 218] : [190, 130, 30], (y * N + x) * 3)
    }
  const m = await lensMask(await sharp(rgb, { raw: { width: N, height: N, channels: 3 } }).png().toBuffer(), N)
  assert.equal(m.length, N * N)
  assert.equal(m[256 * N + 150], 255, 'lens centre')
  assert.equal(m[100 * N + 400], 0, 'rivet')
  assert.equal(m[256 * N + 400], 0, 'frame')
})

test('portrait: AVIF and WebP at 480/960/1600w, no upscaling', async () => {
  const src = join(tmp, 'sample.png')
  await sharp({ create: { width: 1200, height: 1500, channels: 3, background: '#b08d57' } }).png().toFile(src)
  const files: string[] = await optimizePortrait(src, 'sample', join(tmp, 'img'))
  assert.equal(files.length, PORTRAIT_WIDTHS.length * 2)
  for (const f of files) {
    const w = Number(f.match(/-(\d+)\./)![1])
    assert.equal((await sharp(f).metadata()).width, Math.min(w, 1200), f)
  }
})

test('video: H.264 MP4, WebM and a poster, silent', { skip: spawnSync('ffmpeg', ['-version']).status !== 0 && 'no ffmpeg' }, () => {
  const src = join(tmp, 'sample.mp4')
  const gen = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=duration=2:size=640x360:rate=24', '-pix_fmt', 'yuv420p', src])
  assert.equal(gen.status, 0, String(gen.stderr))
  const [mp4, webm, poster]: string[] = optimizeVideo(src, 'ambient', join(tmp, 'video'))
  for (const f of [mp4, webm, poster]) assert.ok(existsSync(f) && statSync(f).size > 0, f)
  const probe = (f: string) => spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,codec_type,height', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout
  assert.match(probe(mp4), /h264,video,720/)
  assert.doesNotMatch(probe(mp4), /audio/)
  assert.match(probe(webm), /vp9,video/)
})
