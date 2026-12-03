import * as THREE from 'three'

// Seeded random so every visitor sees the same acetate and fog pattern.
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

function toTexture(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Tortoiseshell acetate: honey base with elongated dark mottling. */
export function tortoiseTexture() {
  const [c, g] = canvas(1024, 1024)
  const r = rng(7)
  g.fillStyle = '#7a4a1d'
  g.fillRect(0, 0, 1024, 1024)
  const blob = (x: number, y: number, rx: number, ry: number, col: string, a: number) => {
    g.save()
    g.translate(x, y)
    g.rotate(-0.35 + r() * 0.2)
    g.scale(1, ry / rx)
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, rx)
    grd.addColorStop(0, col.replace('A', String(a)))
    grd.addColorStop(1, col.replace('A', '0'))
    g.fillStyle = grd
    g.beginPath()
    g.arc(0, 0, rx, 0, Math.PI * 2)
    g.fill()
    g.restore()
  }
  for (let i = 0; i < 260; i++) blob(r() * 1024, r() * 1024, 30 + r() * 90, 12 + r() * 30, 'rgba(48,22,8,A)', 0.55 + r() * 0.4)
  for (let i = 0; i < 160; i++) blob(r() * 1024, r() * 1024, 10 + r() * 40, 5 + r() * 14, 'rgba(16,7,3,A)', 0.6 + r() * 0.4)
  for (let i = 0; i < 90; i++) blob(r() * 1024, r() * 1024, 20 + r() * 50, 8 + r() * 16, 'rgba(214,150,70,A)', 0.25 + r() * 0.3)
  const t = toTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(2.2, 2.2)
  return t
}

/** Condensation for the "fogged lens" loading moment: milky base plus droplets. */
export function fogTexture() {
  const [c, g] = canvas(512, 512)
  const r = rng(3)
  g.fillStyle = 'rgba(255,255,255,0.55)'
  g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 900; i++) {
    const x = r() * 512
    const y = r() * 512
    const rad = 0.6 + r() * r() * 7
    g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`
    g.beginPath()
    g.arc(x, y, rad, 0, Math.PI * 2)
    g.fill()
  }
  return toTexture(c)
}

/** Inside-temple print, like real frames: model, size marking, maker. */
export function templePrintTexture(text: string) {
  const [c, g] = canvas(1024, 64)
  g.clearRect(0, 0, 1024, 64)
  g.fillStyle = '#d8c29d'
  g.font = '500 30px Commissioner, Arial, sans-serif'
  g.textBaseline = 'middle'
  g.letterSpacing = '6px'
  g.fillText(text, 24, 34)
  return toTexture(c)
}

/** Soft round sprite for bokeh discs. */
/** The map pin: the shop's navy (--fascia) core in a soft pale halo, so it still reads against the dusk town. */
export function pinTexture() {
  const [c, g] = canvas(128, 128)
  const halo = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  halo.addColorStop(0, 'rgba(255,244,228,0.95)')
  halo.addColorStop(0.55, 'rgba(255,238,214,0.8)')
  halo.addColorStop(1, 'rgba(255,238,214,0)')
  g.fillStyle = halo
  g.fillRect(0, 0, 128, 128)
  g.fillStyle = '#1e2b3c'
  g.beginPath()
  g.arc(64, 64, 22, 0, Math.PI * 2)
  g.fill()
  return toTexture(c)
}

/** Light pool behind the object, so the void is warm rather than flat black. */
export function poolTexture(inner: string, outer: string) {
  const [c, g] = canvas(512, 512)
  const grd = g.createRadialGradient(256, 256, 0, 256, 256, 256)
  grd.addColorStop(0, inner)
  grd.addColorStop(1, outer)
  g.fillStyle = grd
  g.fillRect(0, 0, 512, 512)
  return toTexture(c)
}

/** Shutter gobo: warm slats with soft edges, projected by the sun spotlight. */
export function shutterTexture() {
  const [c, g] = canvas(512, 512)
  g.fillStyle = '#000'
  g.fillRect(0, 0, 512, 512)
  const slats = 9
  for (let i = 0; i < slats; i++) {
    const y = 40 + i * 48
    const grd = g.createLinearGradient(0, y, 0, y + 30)
    grd.addColorStop(0, 'rgba(255,255,255,0)')
    grd.addColorStop(0.3, 'rgba(255,255,255,1)')
    grd.addColorStop(0.7, 'rgba(255,255,255,1)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(70, y, 372, 30)
  }
  return toTexture(c, false)
}

/** Fine plaster grain for the sunlit wall. */
export function plasterTexture() {
  const [c, g] = canvas(512, 512)
  const r = rng(11)
  const img = g.createImageData(512, 512)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 150 + r() * 70
    img.data[i] = v
    img.data[i + 1] = v * 0.93
    img.data[i + 2] = v * 0.85
    img.data[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  const t = toTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(4, 3)
  return t
}

/** Lens caustic: the bright focused patch light makes after passing a lens. */
export function causticTexture() {
  const [c, g] = canvas(256, 256)
  const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128)
  grd.addColorStop(0, 'rgba(255,236,205,0.95)')
  grd.addColorStop(0.55, 'rgba(255,214,160,0.5)')
  grd.addColorStop(0.8, 'rgba(190,210,255,0.18)')
  grd.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 256, 256)
  return toTexture(c)
}


export type ChartLine = { text: string; size: number; label: string; font?: 'serif' | 'sans' }

/**
 * Snellen-style chart (metric 6/x acuity labels, as used in Cyprus and the UK).
 * Returns a sharp and a defocused version of the same chart.
 */
export function chartTextures(lines: ChartLine[]) {
  const W = 1536
  const H = 2048
  const [c, g] = canvas(W, H)
  const bg = g.createRadialGradient(W / 2, H * 0.45, 100, W / 2, H * 0.45, H * 0.75)
  bg.addColorStop(0, '#221a14')
  bg.addColorStop(1, '#0e0c0a')
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  let y = 220
  for (const line of lines) {
    const fam = line.font === 'sans' ? 'Commissioner, Arial, sans-serif' : '"Noto Serif Display", Georgia, serif'
    g.font = `${line.font === 'sans' ? 500 : 400} ${line.size}px ${fam}`
    g.fillStyle = '#eee7db'
    g.textAlign = 'center'
    g.textBaseline = 'alphabetic'
    g.letterSpacing = `${Math.round(line.size * 0.18)}px`
    y += line.size
    g.fillText(line.text, W / 2, y)
    g.font = '500 24px Commissioner, Arial, sans-serif'
    g.letterSpacing = '2px'
    g.fillStyle = '#a39886'
    g.textAlign = 'left'
    g.fillText(line.label, 90, y - line.size * 0.35)
    y += Math.max(54, line.size * 0.55)
  }
  // Duochrome panel: the red/green balance test at the foot of every chart, muted.
  const py = Math.min(y + 40, H - 210)
  g.fillStyle = '#4a2420'
  g.fillRect(W / 2 - 420, py, 420, 150)
  g.fillStyle = '#23402f'
  g.fillRect(W / 2, py, 420, 150)
  g.font = '400 64px "Noto Serif Display", Georgia, serif'
  g.fillStyle = '#0e0c0a'
  g.textAlign = 'center'
  g.letterSpacing = '10px'
  g.fillText('Ε Ο Ζ', W / 2 - 210, py + 98)
  g.fillText('Π Α Φ', W / 2 + 210, py + 98)

  // Defocus: downsample, blur where supported, upsample.
  const [small, sg] = canvas(W / 8, H / 8)
  sg.filter = 'blur(3px)'
  sg.drawImage(c, 0, 0, W / 8, H / 8)
  const [soft, so] = canvas(W, H)
  so.imageSmoothingQuality = 'high'
  so.drawImage(small, 0, 0, W, H)

  return { sharp: toTexture(c), soft: toTexture(soft), aspect: W / H }
}
