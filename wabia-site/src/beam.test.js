/* eslint-env node */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lengths, meander, shifted, sliceFrom } from './beam.js';

test('shifted moves a line sideways, parallel to it', () => {
  assert.deepEqual(
    shifted(
      [
        [0, 0],
        [0, 10],
        [0, 20]
      ],
      5
    ),
    [
      [-5, 0],
      [-5, 10],
      [-5, 20]
    ]
  );
  // A right-angle turn stays square: the corner moves out along the mitre.
  assert.deepEqual(
    shifted(
      [
        [0, 0],
        [10, 0],
        [10, 10]
      ],
      2
    ),
    [
      [0, 2],
      [8, 2],
      [8, 10]
    ]
  );
});

// The radius of the circle through three points.
const radius = (a, b, c) => {
  const twice = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const d = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  return twice < 1e-12 ? Infinity : (d(a, b) * d(b, c) * d(c, a)) / (2 * twice);
};

test('meander starts on the left under the logo and swings between a quarter and three quarters of the window', () => {
  const pts = meander(1440, 900, 0, 9000);
  assert.deepEqual(pts[0], [360, 0]);
  const xs = pts.map(p => p[0]);
  assert.ok(Math.min(...xs) >= 360 - 1e-9 && Math.max(...xs) <= 1080 + 1e-9);
  assert.ok(Math.max(...xs) > 1079, 'reaches the right');
});

test('meander runs from top to bottom, a point every step px down the page', () => {
  const pts = meander(390, 844, -300, 5000, 6);
  assert.equal(pts[0][1], -300);
  assert.ok(pts.every((p, i) => p[1] === -300 + 6 * i));
  assert.ok(pts[pts.length - 1][1] >= 5000 && pts[pts.length - 2][1] < 5000);
});

test('meander is back on the left after max(1.8 × width, 1.25 × screen height)', () => {
  for (const [w, vh, wave] of [
    [390, 844, 1055],
    [1440, 900, 2592]
  ]) {
    const pts = meander(w, vh, 0, 2 * wave, 1).filter(p => p[1] > wave / 2 && p[1] < 1.5 * wave);
    const low = pts.reduce((a, b) => (b[0] < a[0] ? b : a));
    assert.ok(Math.abs(low[1] - wave) <= 1, `${w}x${vh}: back on the left at ${low[1]}`);
  }
});

test('meander never bends tighter than 1.25 half-widths of the band (a quarter of the window)', () => {
  for (const [w, vh] of [
    [1440, 900],
    [390, 844],
    [768, 1024],
    [1920, 1080],
    [320, 568]
  ]) {
    const pts = meander(w, vh, -200, 4000);
    let min = Infinity;
    for (let i = 4; i < pts.length - 4; i++) min = Math.min(min, radius(pts[i - 4], pts[i], pts[i + 4]));
    assert.ok(min >= 1.25 * (w / 4), `${w}x${vh}: tightest bend ${min.toFixed(1)}`);
  }
});

test('lengths adds up the distances along a line', () => {
  assert.deepEqual(
    lengths([
      [0, 0],
      [3, 4],
      [3, 10]
    ]),
    [0, 5, 11]
  );
});

test('sliceFrom starts at the last whole period along the line at or before point i0 and ends at point i1', () => {
  const pts = [
    [0, 0],
    [0, 100],
    [0, 200],
    [0, 300],
    [0, 400]
  ];
  const cum = lengths(pts);
  assert.equal(sliceFrom(pts, cum, 3, 4, 240), 'M0 240L0 300L0 400');
  assert.equal(sliceFrom(pts, cum, 0, 2, 240), 'M0 0L0 100L0 200');
  // Exactly on a point: no repeated point.
  assert.equal(
    sliceFrom(
      [
        [0, 0],
        [0, 120],
        [0, 240],
        [0, 360]
      ],
      [0, 120, 240, 360],
      3,
      3,
      240
    ),
    'M0 240L0 360'
  );
});

test('sliceFrom with period 0 starts at point i0', () => {
  const pts = [
    [0, 0],
    [0, 100],
    [0, 200],
    [0, 300]
  ];
  assert.equal(sliceFrom(pts, lengths(pts), 1, 3, 0), 'M0 100L0 200L0 300');
});
