/* eslint-env node */
import test from 'node:test';
import assert from 'node:assert/strict';
import { band, lengths, meander, reachFor, slant, sliceFrom, squeeze, swing, weave } from './beam.js';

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

test('swing is max(1.8 × width, 1.25 × screen height)', () => {
  assert.equal(swing(390, 844), 1055);
  assert.equal(swing(1440, 900), 2592);
});

test('reachFor is 1.2 × the pull, between 0.45 and 1 screen height', () => {
  assert.equal(reachFor(0, 900), 405);
  assert.equal(reachFor(500, 900), 600);
  assert.equal(reachFor(2000, 900), 900);
});

// A van-sized element in the middle of a 1440 px window; the river's centre is at 300 there.
const VAN = { top: 1000, bottom: 1040, cx: 720, half: 36, s: 1, reach: 600 };

test("squeeze puts the river on the element's centre at its narrow width in its rows", () => {
  const [x, h] = squeeze(300, 360, 1020, [VAN]);
  assert.equal(x, 720);
  assert.ok(Math.abs(h - 32.4) < 1e-9, `half-width ${h}`);
});

test('an element wider than the river only moves it', () => {
  assert.deepEqual(squeeze(300, 360, 1020, [{ ...VAN, half: 400 }]), [720, 360]);
});

test('squeeze leaves the river alone away from elements and when they do not show', () => {
  assert.deepEqual(squeeze(300, 360, 1040 + 1.3 * 600, [VAN]), [300, 360]);
  assert.deepEqual(squeeze(300, 360, 1000 - 1.3 * 600 - 1, [VAN]), [300, 360]);
  assert.deepEqual(squeeze(300, 360, 1020, [{ ...VAN, s: 0 }]), [300, 360]);
});

test('an element half shown pulls and narrows the river half way', () => {
  const [x, h] = squeeze(300, 360, 1020, [{ ...VAN, s: 0.5 }]);
  assert.ok(Math.abs(x - 510) < 1e-9 && Math.abs(h - 196.2) < 1e-9, `${x} ${h}`);
});

test('squeeze eases in and out with no kink', () => {
  let last = null;
  for (let y = 1000 - 800; y <= 1040 + 800; y++) {
    const p = squeeze(300, 360, y, [VAN]);
    if (last) {
      assert.ok(Math.abs(p[0] - last[0]) <= (1.875 * 420) / 600 + 1e-9, `x jumps at ${y}`);
      assert.ok(Math.abs(p[1] - last[1]) <= (1.875 * 327.6) / 780 + 1e-9, `half-width jumps at ${y}`);
    }
    last = p;
  }
});

test('it narrows before it pulls', () => {
  const [x, h] = squeeze(300, 360, 1000 - 600, [VAN]);
  assert.equal(x, 300);
  assert.ok(h < 360, `half-width ${h}`);
});

test('slant is 1 on a vertical river and √2 at 45°, at the ends too', () => {
  assert.equal(slant([5, 5, 5], 1, 6), 1);
  for (const i of [0, 1, 3]) assert.ok(Math.abs(slant([0, 6, 12, 18], i, 6) - Math.SQRT2) < 1e-12);
});

test('band runs down the left bank and back up the right, closed; round ends in a half circle', () => {
  assert.equal(band([0, 0], [10, 10], [0, 5], false), 'M0 0L0 5L10 5L10 0Z');
  assert.equal(band([0, 0], [10, 10], [0, 5], true), 'M0 0L0 5A5 5 0 0 0 10 5L10 0Z');
  assert.equal(band([0], [10], [0], false), '');
});

test('weave stays within 0.85, and every strand crosses to the other bank and over every other strand', () => {
  for (const wave of [2592, 1055]) {
    const rows = [];
    for (let y = 0; y <= 3 * wave; y += 6) rows.push([0, 1, 2, 3, 4, 5, 6].map(j => weave(y, j, wave)));
    assert.ok(rows.every(r => r.every(v => Math.abs(v) <= 0.85)));
    for (let j = 0; j < 7; j++)
      assert.ok(rows.some(r => r[j] > 0.3) && rows.some(r => r[j] < -0.3), `strand ${j} visits both banks`);
    for (let a = 0; a < 7; a++)
      for (let b = a + 1; b < 7; b++)
        assert.ok(rows.some(r => r[a] > r[b]) && rows.some(r => r[a] < r[b]), `strands ${a} and ${b} cross`);
  }
});

// The search card, a little below the van-sized element and within its reach.
const NEXT = { top: 1740, bottom: 2080, cx: 1117, half: 258, s: 1, reach: 900 };

test("inside an element's rows its own centre and width win, even with another element within reach", () => {
  const [x, h] = squeeze(300, 360, 1020, [VAN, NEXT]);
  assert.ok(Math.abs(x - 720) < 0.5 && Math.abs(h - 32.4) < 0.5, `${x} ${h}`);
});

test('between two elements the river runs from one to the other with no kink', () => {
  const at = y => squeeze(300, 360, y, [VAN, NEXT]);
  for (let y = 1041; y < 1740; y++) {
    const [a, b, c] = [at(y - 1), at(y), at(y + 1)];
    assert.ok(b[0] >= 300 - 1e-9 && b[0] <= 1117 + 1e-9, `x ${b[0]} at ${y}`);
    assert.ok(Math.abs(a[0] - 2 * b[0] + c[0]) <= 0.1 && Math.abs(a[1] - 2 * b[1] + c[1]) <= 0.1, `kink at ${y}`);
  }
});

test('between two elements the river crosses over evenly, at most 2.4 times the average slope', () => {
  const at = y => squeeze(300, 360, y, [VAN, NEXT])[0];
  let steepest = 0;
  for (let y = 1041; y < 1740; y++) steepest = Math.max(steepest, Math.abs(at(y + 1) - at(y)));
  assert.ok(steepest <= (2.4 * (1117 - 720)) / (1740 - 1040), `steepest ${steepest}`);
});

test('strands drift across the river gently, like water: at most half their room per 100 px down the page', () => {
  for (const wave of [2592, 1055]) {
    for (let j = 0; j < 7; j++) {
      for (let y = 0; y <= 3 * wave; y += 10) {
        assert.ok(Math.abs(weave(y + 100, j, wave) - weave(y, j, wave)) <= 0.5, `strand ${j} at ${y} (wave ${wave})`);
      }
    }
  }
});
