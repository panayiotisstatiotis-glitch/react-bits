/** Momentum for the 360° viewer. Pure maths, no DOM or three.js. */

/** Fling decay time constant (s). */
export const SPIN_TAU = 0.35
/** Below this speed (rad/s) the spin stops. */
export const SPIN_STOP = 0.01
/** A drag turns the frame 1:1: this many radians per CSS pixel. */
export const RAD_PER_PX = 0.01
/** Arrow keys turn by 15°. */
export const KEY_STEP = Math.PI / 12

export type Spin = { angle: number; velocity: number }

/** Exponential velocity decay, integrated exactly, so every frame rate lands on the same angle. */
export function stepSpin(s: Spin, dt: number): Spin {
  const k = Math.exp(-dt / SPIN_TAU)
  const velocity = s.velocity * k
  return {
    angle: s.angle + s.velocity * SPIN_TAU * (1 - k),
    velocity: Math.abs(velocity) < SPIN_STOP ? 0 : velocity,
  }
}

/** Release speed (rad/s) from pointer samples (t in ms, x in px) of the last 100 ms. Held still → 0. */
export function releaseVelocity(samples: { t: number; x: number }[], now: number): number {
  const recent = samples.filter((s) => now - s.t <= 100)
  if (recent.length < 2) return 0
  const a = recent[0]
  const b = recent[recent.length - 1]
  return b.t > a.t ? ((b.x - a.x) * RAD_PER_PX * 1000) / (b.t - a.t) : 0
}
