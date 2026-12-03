// Cuts the photos and the opening clip listed in src/content/photos.ts out of the shop video.
// usage: node scripts/photos.mjs path/to/shop-video.mov
// Frames are taken at the exact second, cropped, and saved as AVIF + WebP at every width up to the
// source width. No retouching and no upscaling: a sharper copy of the video gives sharper photos.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, statSync } from 'node:fs'
import sharp from 'sharp'
import { PHOTOS, CLIP, VIDEO, photoSize, photoWidths } from '../src/content/photos.ts'

const video = process.argv[2]
if (!video) throw new Error('usage: node scripts/photos.mjs path/to/shop-video.mov')
const probe = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', video], { encoding: 'utf8' })
const [vw, vh] = probe.trim().split(',').map(Number)
if (vw !== VIDEO.width || vh !== VIDEO.height) throw new Error(`video is ${vw}×${vh}; set VIDEO in src/content/photos.ts to match first`)

const frame = (t) =>
  // accurate seek: decode from a second before, then take the first frame at or after t
  execFileSync('ffmpeg', ['-v', 'error', '-ss', String(Math.max(0, t - 1)), '-i', video, '-vf', `select='gte(t,${Math.min(t, 1)})'`, '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', '-'], { maxBuffer: 64 << 20 })

const px = (crop) => ({ left: Math.round(crop[0] * vw), top: Math.round(crop[1] * vh), ...photoSize(crop) })

async function exportPhoto(id, t, crop) {
  const base = sharp(frame(t)).extract(px(crop))
  for (const w of photoWidths(crop)) {
    const img = base.clone().resize({ width: w, withoutEnlargement: true })
    await img.clone().avif({ quality: 62, effort: 6 }).toFile(`public/photos/${id}-${w}.avif`)
    await img.clone().webp({ quality: 82, effort: 6 }).toFile(`public/photos/${id}-${w}.webp`)
  }
}

rmSync('public/photos', { recursive: true, force: true })
mkdirSync('public/photos', { recursive: true })
for (const p of PHOTOS) await exportPhoto(p.id, p.t, p.crop)

// The clip: trimmed, cropped, no audio; the last second crossfades into the first so the loop has no seam.
const { left, top, width, height } = px(CLIP.crop)
const d = CLIP.duration
const graph = `[0:v]crop=${width}:${height}:${left}:${top},setpts=PTS-STARTPTS,split[a][b];` +
  `[a]trim=1:${d},setpts=PTS-STARTPTS[body];[b]trim=0:1,setpts=PTS-STARTPTS[head];` +
  `[body][head]xfade=transition=fade:duration=1:offset=${d - 2},format=yuv420p[v]`
const clipIn = ['-v', 'error', '-y', '-ss', String(CLIP.start), '-t', String(d), '-i', video, '-filter_complex', graph, '-map', '[v]', '-an']
mkdirSync('public/video', { recursive: true })
execFileSync('ffmpeg', [...clipIn, '-c:v', 'libx264', '-crf', '24', '-preset', 'slow', '-profile:v', 'high', '-movflags', '+faststart', `public/video/${CLIP.id}.mp4`])
execFileSync('ffmpeg', [...clipIn, '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', '-row-mt', '1', `public/video/${CLIP.id}.webm`])
// Poster: the loop's first frame (one second into the cut), so the still and the video line up.
await exportPhoto(`${CLIP.id}-poster`, CLIP.start + 1, CLIP.crop)

for (const ext of ['mp4', 'webm']) {
  const kb = statSync(`public/video/${CLIP.id}.${ext}`).size / 1024
  if (kb > 2048) throw new Error(`${CLIP.id}.${ext} is ${kb.toFixed(0)} KB, over the 2 MB budget`)
  console.log(`${CLIP.id}.${ext}: ${kb.toFixed(0)} KB`)
}
console.log(`${PHOTOS.length} photos → public/photos/`)
