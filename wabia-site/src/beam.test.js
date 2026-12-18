/* eslint-env node */
import test from 'node:test';
import assert from 'node:assert/strict';
import { beamPath, progressAt, spreadAt, tEnter } from './beam.js';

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
