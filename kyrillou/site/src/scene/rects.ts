import { ScrollTrigger } from 'gsap/ScrollTrigger'

// Layout boxes for the per-frame scene code. getBoundingClientRect() in a frame loop forces layout
// every frame, so boxes are measured once and cleared when the layout can have changed (resize,
// ScrollTrigger refresh); positions follow from scrollY.
type Box = { x: number; y: number; w: number; h: number }
const boxes = new Map<Element, Box>()
const offsets = new Map<Element, { x: number; y: number }>()
const clear = () => (boxes.clear(), offsets.clear())
ScrollTrigger.addEventListener('refresh', clear)
if (typeof window !== 'undefined') window.addEventListener('resize', clear)

function doc(el: Element): Box {
  let b = boxes.get(el)
  if (!b) {
    const r = el.getBoundingClientRect()
    boxes.set(el, (b = { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }))
  }
  return b
}

/** Viewport rect of an element that scrolls normally (not sticky). */
export function view(el: Element) {
  const b = doc(el)
  const top = b.y - scrollY
  return { left: b.x, top, width: b.w, height: b.h, bottom: top + b.h }
}

/** Viewport rect of `el`, which sits inside `pin`, a `position: sticky; top: 0` first child of `section`. */
export function inPin(el: Element, pin: Element, section: Element) {
  let o = offsets.get(el)
  if (!o) {
    const a = el.getBoundingClientRect()
    const p = pin.getBoundingClientRect() // both pinned alike, so their difference holds at any scroll
    offsets.set(el, (o = { x: a.left - p.left, y: a.top - p.top }))
  }
  const s = view(section)
  const ph = doc(pin).h
  const pinTop = Math.min(Math.max(0, s.top), s.bottom - ph)
  const w = doc(el).w
  const h = doc(el).h
  const left = doc(pin).x + o.x
  return { left, top: pinTop + o.y, width: w, height: h }
}
