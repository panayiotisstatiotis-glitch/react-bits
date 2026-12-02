import { test } from 'node:test'
import assert from 'node:assert/strict'
import { releaseVelocity, stepSpin } from '../src/scene/spin.ts'

const run = (velocity: number, seconds: number, dt = 1 / 60) => {
  let s = { angle: 0, velocity }
  for (let t = 0; t < seconds - 1e-9; t += dt) s = stepSpin(s, dt)
  return s
}

test('velocity 6 rad/s → after 0.35 s ≈ 6/e (±2%)', () => {
  const v = run(6, 0.35).velocity
  assert.ok(Math.abs(v - 6 / Math.E) <= 0.02 * (6 / Math.E), `velocity ${v}`)
})

test('after 3 s velocity is 0', () => {
  assert.equal(run(6, 3).velocity, 0)
})

test('angle increases monotonically while velocity > 0', () => {
  let s = { angle: 0, velocity: 6 }
  while (s.velocity > 0) {
    const next = stepSpin(s, 1 / 60)
    assert.ok(next.angle > s.angle, `angle ${next.angle} after ${s.angle}`)
    s = next
  }
})

test('release velocity comes from the last 100 ms of samples; holding still gives none', () => {
  // 1 px per ms for 200 ms → 1000 px/s → 10 rad/s at 0.01 rad/px
  const moving = Array.from({ length: 21 }, (_, i) => ({ t: i * 10, x: i * 10 }))
  assert.ok(Math.abs(releaseVelocity(moving, 200) - 10) < 1e-9)
  // same drag, then held still for 150 ms before release
  assert.equal(releaseVelocity([...moving, { t: 350, x: 200 }], 350), 0)
})
