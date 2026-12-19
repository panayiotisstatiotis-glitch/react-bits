/* eslint-env node */
import test from 'node:test';
import assert from 'node:assert/strict';
import { beamPath, lengths, meander, progressAt, riverTo, sliceFrom, spreadAt, tEnter } from './beam.js';

test('progressAt finds the segment the tip is on and how far along it is', () => {
  const ats = [0, 100, 100, 300];
  assert.deepEqual(progressAt(ats, 50), { k: 0, f: 0.5 });
  assert.deepEqual(progressAt(ats, -5), { k: -1, f: 0 });
  assert.deepEqual(progressAt(ats, 100), { k: 2, f: 0 });
  assert.deepEqual(progressAt(ats, 200), { k: 2, f: 0.5 });
  assert.deepEqual(progressAt(ats, 400), { k: 3, f: 0 });
});

test('spreadAt leaves a route without horizontal runs alone', () => {
  const pts = [
    [0, 0],
    [0, 100],
    [0, 300]
  ];
  assert.deepEqual(spreadAt(pts, [0, 100, 300], [true, true, true]), [0, 100, 300]);
});

test('spreadAt gives a horizontal run scroll time, half before and half after', () => {
  const pts = [
    [0, 0],
    [0, 100],
    [400, 100],
    [400, 300]
  ];
  // The 400px run takes 0.5 × 400 = 200px of scroll, split 100 / 100 around the moment it would have been drawn.
  assert.deepEqual(spreadAt(pts, [0, 100, 100, 300], [true, true, true, true]), [0, 0, 200, 300]);
});

test('spreadAt leaves runs that touch a scene-timed node to the scene', () => {
  const pts = [
    [0, 0],
    [0, 100],
    [400, 100]
  ];
  assert.deepEqual(spreadAt(pts, [0, 100, 150], [true, true, false]), [0, 100, 150]);
});

test('spreadAt never lets the tip run backwards', () => {
  const pts = [
    [0, 0],
    [0, 10],
    [400, 10]
  ];
  const ats = spreadAt(pts, [0, 10, 10], [true, true, true]);
  assert.deepEqual(ats, [0, 0, 110]);
  ats.slice(1).forEach((a, i) => assert.ok(a >= ats[i]));
});

test('beamPath draws nothing before the start', () => {
  assert.deepEqual(
    beamPath(
      [
        [0, 0],
        [0, 100]
      ],
      -1,
      0
    ),
    { d: '', tip: null, tail: '' }
  );
});

test('beamPath draws up to the tip, part way along the current segment', () => {
  const { d, tip } = beamPath(
    [
      [10, 0],
      [10, 100]
    ],
    0,
    0.25
  );
  assert.equal(d, 'M10 0L10 25');
  assert.deepEqual(tip, [10, 25]);
});

test('beamPath rounds a right-angle corner with a curve through the corner point', () => {
  const { d, tip } = beamPath(
    [
      [0, 0],
      [0, 100],
      [100, 100]
    ],
    1,
    1
  );
  // Straight down to 14px before the corner, a quadratic curve through it, then straight on.
  assert.equal(d, 'M0 0L0 86Q0 100 14 100L100 100');
  assert.deepEqual(tip, [100, 100]);
});

test('beamPath shrinks the rounding to fit short segments and skips repeated points', () => {
  const { d } = beamPath(
    [
      [0, 0],
      [0, 10],
      [0, 10],
      [100, 10]
    ],
    3,
    0
  );
  assert.equal(d, 'M0 0L0 5Q0 10 5 10L100 10');
  assert.ok(!d.includes('NaN'));
});

test('beamPath returns the last stretch before the tip as the hot tail, rounded like the line', () => {
  const { d, tail } = beamPath(
    [
      [0, 0],
      [0, 100],
      [100, 100]
    ],
    1,
    0.5,
    { hot: 80 }
  );
  assert.equal(d, 'M0 0L0 86Q0 100 14 100L50 100');
  // About 80px back from the tip at (50, 100): 36px along the bottom, the curve (~24px), ~20px up the side.
  assert.match(tail, /^M0 6\d(\.\d)?L0 86Q0 100 14 100L50 100$/);
});

test('beamPath gives the whole line as the tail when the line is shorter than the hot stretch', () => {
  const { d, tail } = beamPath(
    [
      [0, 0],
      [0, 40]
    ],
    1,
    0,
    { hot: 80 }
  );
  assert.equal(tail, d);
});

test('beamPath can draw the line from the tip back to the start', () => {
  const { d } = beamPath(
    [
      [0, 0],
      [0, 100],
      [100, 100]
    ],
    1,
    0.5,
    { reverse: true }
  );
  // The same line as 'M0 0L0 86Q0 100 14 100L50 100', walked the other way.
  assert.equal(d, 'M50 100L14 100Q0 100 0 86L0 0');
});

test('beamPath shifts the line sideways, mitred at corners, with corners parallel to the unshifted one', () => {
  const pts = [
    [0, 0],
    [0, 100],
    [100, 100]
  ];
  // 4px to the right of the direction of travel: left of a line going down, below one going right. The unshifted
  // corner runs from (0, 86) to (14, 100); the outer strand turns wider (18px) and the inner one tighter (10px), so
  // both leave and rejoin the straight parts level with it.
  assert.equal(beamPath(pts, 2, 0, { shift: 4 }).d, 'M-4 0L-4 86Q-4 104 14 104L100 104');
  assert.equal(beamPath(pts, 2, 0, { shift: -4 }).d, 'M4 0L4 86Q4 96 14 96L100 96');
});

test('spreadAt caps how early a run starts and how late it ends, so the tip stays on screen', () => {
  const pts = [
    [0, 0],
    [0, 100],
    [400, 100],
    [400, 300]
  ];
  const flow = [true, true, true, true];
  assert.deepEqual(spreadAt(pts, [0, 100, 100, 300], flow, { lead: 40 }), [0, 60, 200, 300]);
  assert.deepEqual(spreadAt(pts, [0, 100, 100, 300], flow, { lag: 30 }), [0, 0, 130, 300]);
});

test('tEnter finds where a segment first enters a box', () => {
  const box = { left: 40, right: 60, top: 0, bottom: 100 };
  assert.equal(tEnter([0, 50], [100, 50], box), 0.4);
  assert.equal(tEnter([50, 50], [100, 50], box), 0);
  assert.equal(tEnter([0, 150], [100, 150], box), Infinity);
  assert.equal(tEnter([50, 50], [50, 50], box), 0);
  assert.equal(tEnter([0, 50], [0, 50], box), Infinity);
});

// The winding river: anchors become a dense line, its corners wide bends and its long runs gentle waves.
const close = (p, q, e = 1) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= e;
// x where a top-to-bottom line crosses height y.
const xAt = (line, y) => {
  const i = line.findIndex(p => p[1] >= y);
  const [a, b] = [line[i - 1], line[i]];
  return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
};

test('riverTo puts the front at fraction f between where two anchors sit on the line', () => {
  assert.ok(
    close(
      riverTo(
        [
          [0, 0],
          [0, 100]
        ],
        0,
        0.3
      ).at(-1),
      [0, 30],
      0.01
    )
  );
  const pts = [
    [0, 0],
    [0, 1000],
    [1000, 1000],
    [1000, 2000]
  ];
  // A corner's anchor sits in the middle of its bend: a quarter of the radius in from each side.
  assert.ok(close(riverTo(pts, 1, 0, { r: 140 }).at(-1), [35, 965]));
  assert.ok(close(riverTo(pts, 1, 0.5, { r: 140 }).at(-1), [500, 1000]));
  // A held stage repeats its point: the front waits there.
  assert.ok(
    close(
      riverTo(
        [
          [0, 0],
          [0, 500],
          [0, 500],
          [0, 900]
        ],
        1,
        0.7
      ).at(-1),
      [0, 500],
      0.01
    )
  );
  assert.deepEqual(
    riverTo(
      [
        [0, 0],
        [0, 100]
      ],
      -1,
      0
    ),
    []
  );
});

test('riverTo rounds a corner over the full radius, the same wherever the front is', () => {
  const pts = [
    [0, 0],
    [0, 1000],
    [1000, 1000],
    [1000, 2000]
  ];
  const early = riverTo(pts, 1, 0.2, { r: 140 });
  const late = riverTo(pts, 1, 0.9, { r: 140 });
  assert.deepEqual(early.slice(0, -1), late.slice(0, early.length - 1));
  assert.ok(late.every(p => Math.hypot(p[0], p[1] - 1000) > 45)); // never near the sharp corner
  assert.ok(late.some(p => close(p, [35, 965])));
  // Anchors past the one after next never change the line up to the front.
  assert.deepEqual(riverTo([...pts, [2000, 2000]], 1, 0.5, { r: 140 }), riverTo(pts, 1, 0.5, { r: 140 }));
});

test('riverTo swings a long run toward the middle of the window and back to its lane at both ends', () => {
  const opts = { amp: 56, wave: 560, w: 1000 };
  const left = riverTo(
    [
      [100, 0],
      [100, 2000]
    ],
    1,
    0,
    opts
  ).map(p => p[0] - 100);
  assert.ok(Math.max(...left) >= 50 && Math.max(...left) <= 60, `swing ${Math.max(...left)}`);
  assert.ok(Math.min(...left) > -0.5);
  assert.ok(Math.abs(left[0]) < 1 && Math.abs(left.at(-1)) < 1);
  const right = riverTo(
    [
      [900, 0],
      [900, 2000]
    ],
    1,
    0,
    opts
  ).map(p => p[0] - 900);
  assert.ok(Math.min(...right) <= -50 && Math.max(...right) < 0.5);
  const across = riverTo(
    [
      [0, 500],
      [2000, 500]
    ],
    1,
    0,
    opts
  ).map(p => p[1]);
  assert.ok(Math.min(...across) <= 450 && Math.max(...across) < 500.5); // across the page: up
});

test('riverTo keeps a straight run straight', () => {
  const line = riverTo(
    [
      [100, 0],
      [100, 2000]
    ],
    1,
    0,
    { amp: 56, wave: 560, w: 1000, straight: [true] }
  );
  assert.ok(line.every(p => Math.abs(p[0] - 100) < 0.01));
});

test('riverTo never bends tighter than about 0.7 × its radius, in steps of about 6px', () => {
  const pts = [
    [100, 0],
    [100, 2000],
    [1100, 2000],
    [1100, 3000]
  ];
  const line = riverTo(pts, 3, 0, { r: 140, amp: 56, wave: 560, w: 1200 });
  const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let i = 1; i + 1 < line.length; i++) {
    const [a, b, c] = [line[i - 1], line[i], line[i + 1]];
    const turn = Math.abs(
      Math.atan2(
        (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]),
        (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])
      )
    );
    assert.ok(turn <= (len(a, b) + len(b, c)) / 2 / (0.65 * 140), `turn ${turn.toFixed(3)} at ${b}`);
    assert.ok(len(a, b) <= 9, `step ${len(a, b)} at ${b}`);
  }
});

test('riverTo anchors the waves of a run into a held stage at the stage, so they stay put while it is held', () => {
  const opts = { amp: 56, wave: 560, w: 1000, held: [false, true] };
  const a = riverTo(
    [
      [100, 0],
      [100, 2000]
    ],
    1,
    0,
    opts
  );
  const b = riverTo(
    [
      [100, -1000],
      [100, 2000]
    ],
    1,
    0,
    opts
  );
  for (const y of [800, 1200, 1600, 1900]) assert.ok(Math.abs(xAt(a, y) - xAt(b, y)) < 0.5, `at ${y}`);
});

test('riverTo from a later anchor draws the same line as from the start', () => {
  const pts = [
    [0, 0],
    [0, 1000],
    [1000, 1000],
    [1000, 2000],
    [2000, 2000]
  ];
  const opts = { r: 140, amp: 56, wave: 560, w: 2000 };
  const all = riverTo(pts, 3, 0.4, opts);
  const cut = riverTo(pts, 3, 0.4, { ...opts, from: 2 });
  assert.ok(cut.length < all.length);
  assert.deepEqual(cut, all.slice(all.length - cut.length));
});

test('beamPath with r 0 draws straight pieces only', () => {
  const pts = [
    [0, 0],
    [10, 0],
    [10, 10],
    [20, 10]
  ];
  assert.ok(!beamPath(pts, 3, 0, { r: 0 }).d.includes('Q'));
  assert.ok(!beamPath(pts, 3, 0, { r: 0, shift: 3, reverse: true }).d.includes('Q'));
  assert.equal(beamPath(pts, 3, 0, { r: 0 }).d, 'M0 0L10 0L10 10L20 10');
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
