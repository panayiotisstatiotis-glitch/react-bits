import { test } from 'node:test'
import assert from 'node:assert/strict'

// rects.ts reads window globals; stub just enough of a DOM.
Object.assign(globalThis, { scrollY: 0, window: { addEventListener() {} } })
const { inPin } = await import('../src/scene/rects.ts')

const box = (left: number, top: number, width: number, height: number) => () => ({ left, top, width, height })

test('inPin ignores the CSS transform look() puts on a pinned child (offsets, not getBoundingClientRect)', () => {
  const pin = { offsetParent: null, getBoundingClientRect: box(0, 0, 1000, 800) }
  const section = { getBoundingClientRect: box(0, 0, 1000, 2400) }
  // the child sits at (100, 50) in layout, but a translateY(30px) mid-animation makes its client rect say y = 80
  const el = { offsetLeft: 100, offsetTop: 50, offsetParent: pin, getBoundingClientRect: box(100, 80, 200, 300) }
  assert.deepEqual(inPin(el as never, pin as never, section as never), { left: 100, top: 50, width: 200, height: 300 })
})

test('inPin sums offsets through positioned wrappers up to the pin', () => {
  const pin = { offsetParent: null, getBoundingClientRect: box(10, 0, 1000, 800) }
  const section = { getBoundingClientRect: box(10, 0, 1000, 2400) }
  const wrap = { offsetLeft: 20, offsetTop: 40, offsetParent: pin }
  const el = { offsetLeft: 5, offsetTop: 6, offsetParent: wrap, getBoundingClientRect: box(0, 999, 10, 10) }
  assert.deepEqual(inPin(el as never, pin as never, section as never), { left: 35, top: 46, width: 10, height: 10 })
})
