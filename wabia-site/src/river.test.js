/* eslint-env node */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  flickTo,
  pacer,
  paddle,
  reachFor,
  ribbon,
  rideAt,
  rows,
  settle,
  SIN,
  squeeze,
  stance,
  stream,
  terraces
} from './river.js';

const SIZES = [
  [1440, 900],
  [390, 844],
  [768, 1024],
  [1920, 1080],
  [320, 568],
  [1000, 600]
];
// Points down one page of river, a px apart.
const down = (p, from = p.first, to = from + 2 * (p.run + p.fall)) => {
  const out = [];
  for (let y = from; y <= to; y++) out.push(stream(p, y));
  return out;
};

test('the river starts on the left, runs to the right, falls, runs back to the left and falls again', () => {
  for (const [w, vh] of SIZES) {
    const p = terraces(w, vh);
    const cycle = p.run + p.fall;
    assert.equal(stream(p, p.first).x, w / 4, `${w}: starts under the logo`);
    for (const [k, x] of [
      [0, 0.75],
      [1, 0.25],
      [2, 0.75]
    ])
      for (const f of [0, 0.5, 0.99])
        assert.ok(Math.abs(stream(p, p.first + k * cycle + p.run + f * p.fall).x - x * w) < 1e-6, `${w}: fall ${k}`);
  }
});

test('a waterfall is half the window wide', () => {
  for (const [w, vh] of SIZES) {
    const p = terraces(w, vh);
    assert.equal(stream(p, p.first + p.run + p.fall / 2).h, w / 4);
  }
});

test('half way along a run the water goes sideways: at least 2.5 px across for each px down', () => {
  for (const [w, vh] of SIZES) {
    const p = terraces(w, vh);
    const y = p.first + p.run / 2;
    assert.ok(Math.abs(stream(p, y + 1).x - stream(p, y - 1).x) / 2 >= 2.5, `${w}x${vh}`);
  }
});

test('the river stays in the window and never thins to a trickle where it runs free', () => {
  for (const [w, vh] of SIZES) {
    const p = terraces(w, vh);
    for (const s of rows(p, p.first, p.first + 3 * (p.run + p.fall), 6, [])) {
      assert.ok(s.x - s.bx >= -1 && s.x + s.bx <= w + 1, `${w}: from ${s.x - s.bx} to ${s.x + s.bx} at ${s.y}`);
      assert.ok(s.h >= 0.07 * w, `${w}: ${s.h} thick at ${s.y}`);
    }
  }
});

test('water always takes time to go down: slowest on the runs, speeding up as it falls', () => {
  const p = terraces(1440, 900);
  const t = down(p).map(s => s.tau);
  for (let i = 1; i < t.length; i++) assert.ok(t[i] > t[i - 1], `at ${i}`);
  const speed = y => 2 / (stream(p, y + 1).tau - stream(p, y - 1).tau);
  const lip = p.first + p.run;
  assert.ok(speed(lip + p.fall - 5) > 2 * speed(lip + 5));
});

test('each row knows how far it is past the nearest lip and base', () => {
  const p = terraces(1440, 900);
  const lip = p.first + p.run;
  const base = lip + p.fall;
  const at = y => [stream(p, y).lip, stream(p, y).base];
  assert.deepEqual(at(lip + 10), [10, 10 - p.fall]);
  assert.deepEqual(at(base + 10), [p.fall + 10, 10]);
  // The second half of a run looks ahead to the next fall.
  assert.deepEqual(at(lip - 10), [-10, -10 - p.fall]);
});

test('rows go down the page from above `from` to below `to`, so they can never cross', () => {
  const p = terraces(390, 844);
  const s = rows(p, 1000, 2000, 8, []);
  assert.ok(s[0].y <= 1000 && s.at(-1).y >= 2000);
  for (let i = 1; i < s.length; i++) assert.ok(s[i].y >= s[i - 1].y && s[i].y - s[i - 1].y <= 8, `at ${s[i].y}`);
  // The rows sit on the page's own grid: they do not swim as the page scrolls.
  assert.ok(rows(p, 1003, 2000, 8, []).some(q => q.y === s[4].y));
});

test('no row mixes two falls: where the nearest fall changes there are two rows on the same line', () => {
  const p = terraces(1440, 900);
  const s = rows(p, p.first, p.first + 3 * (p.run + p.fall), 8, []);
  let changes = 0;
  for (let i = 1; i < s.length; i++) {
    if (s[i].lip >= s[i - 1].lip) continue;
    changes++;
    assert.equal(s[i].y, s[i - 1].y);
  }
  assert.equal(changes, 3);
});

test('the river can be fitted to reach a given row on the left, right at the edge of a fall', () => {
  for (const [w, vh] of SIZES)
    for (const edge of [4000, 7913, 9100]) {
      const p = terraces(w, vh, { edge });
      const plain = terraces(w, vh);
      const s = stream(p, edge - 1e-6);
      assert.ok(Math.abs(s.x - w / 4) < 0.01 && Math.abs(s.lip) < 0.001, `${w}x${vh} to ${edge}: ${s.x} ${s.lip}`);
      assert.ok(Math.abs(p.fall / plain.fall - 1) < 0.35, `${w}x${vh}: falls ${p.fall} for ${plain.fall}`);
    }
});

test('it can start again lower down, on the right, out of the pool of the fall above', () => {
  const p = terraces(1440, 900, { first: 12000, right: true });
  const s = stream(p, 12000);
  assert.ok(s.x === 1080 && s.base === 0);
  assert.ok(Math.abs(stream(p, 12000 + p.run + 50).x - 360) < 1e-6, 'and runs to the left first');
});

const GORGE = { top: 900, bottom: 1500, cx: 720, half: 150, s: 1, reach: 405 };

test('behind a key element the river is on its centre, as narrow as fits', () => {
  const p = terraces(1440, 900);
  const mid = rows(p, 900, 1500, 8, [GORGE]).filter(r => r.y >= 900 && r.y <= 1500);
  assert.ok(mid.every(r => Math.abs(r.x - 720) < 1 && r.h <= 0.9 * 150 + 1e-6));
});

test('the water runs down the slope it is on: the flow is a unit vector along the centre line', () => {
  const p = terraces(1440, 900);
  for (const r of rows(p, 0, 2000, 8, [GORGE])) assert.ok(Math.abs(Math.hypot(r.fx, r.fy) - 1) < 1e-9 && r.fy > 0);
  const run = rows(p, p.first, p.first + p.run, 8, []);
  assert.ok(run[Math.floor(run.length / 2)].fx > 0.9, 'to the right along the first run');
});

/* ---------- squeeze ---------- */
// A small element in the middle of a 1440 px window; the river's centre is at 300 there.
const SMALL = { top: 1000, bottom: 1040, cx: 720, half: 36, s: 1, reach: 600 };
// The search card, a little below it and within its reach.
const NEXT = { top: 1740, bottom: 2080, cx: 1117, half: 258, s: 1, reach: 900 };

test('reachFor is 1.2 × the pull, between 0.45 and 1 screen height', () => {
  assert.equal(reachFor(0, 900), 405);
  assert.equal(reachFor(500, 900), 600);
  assert.equal(reachFor(2000, 900), 900);
});

test("squeeze puts the river on the element's centre at its narrow width in its rows", () => {
  const [x, h] = squeeze(300, 360, 1020, [SMALL]);
  assert.equal(x, 720);
  assert.ok(Math.abs(h - 32.4) < 1e-9, `half-width ${h}`);
});

test('an element wider than the river only moves it', () => {
  assert.deepEqual(squeeze(300, 360, 1020, [{ ...SMALL, half: 400 }]), [720, 360]);
});

test('squeeze leaves the river alone away from elements and when they do not show', () => {
  assert.deepEqual(squeeze(300, 360, 1040 + 1.3 * 600, [SMALL]), [300, 360]);
  assert.deepEqual(squeeze(300, 360, 1000 - 1.3 * 600 - 1, [SMALL]), [300, 360]);
  assert.deepEqual(squeeze(300, 360, 1020, [{ ...SMALL, s: 0 }]), [300, 360]);
});

test('an element half shown pulls and narrows the river half way', () => {
  const [x, h] = squeeze(300, 360, 1020, [{ ...SMALL, s: 0.5 }]);
  assert.ok(Math.abs(x - 510) < 1e-9 && Math.abs(h - 196.2) < 1e-9, `${x} ${h}`);
});

test('squeeze eases in and out with no kink, and narrows before it pulls', () => {
  let last = null;
  for (let y = 1000 - 800; y <= 1040 + 800; y++) {
    const p = squeeze(300, 360, y, [SMALL]);
    if (last) {
      assert.ok(Math.abs(p[0] - last[0]) <= (1.875 * 420) / 600 + 1e-9, `x jumps at ${y}`);
      assert.ok(Math.abs(p[1] - last[1]) <= (1.875 * 327.6) / 780 + 1e-9, `half-width jumps at ${y}`);
    }
    last = p;
  }
  const [x, h] = squeeze(300, 360, 1000 - 600, [SMALL]);
  assert.ok(x === 300 && h < 360, `${x} ${h}`);
});

test("inside an element's rows its own centre and width win, even with another element within reach", () => {
  const [x, h] = squeeze(300, 360, 1020, [SMALL, NEXT]);
  assert.ok(Math.abs(x - 720) < 0.5 && Math.abs(h - 32.4) < 0.5, `${x} ${h}`);
});

test('between two elements the river crosses over evenly, with no kink', () => {
  const at = y => squeeze(300, 360, y, [SMALL, NEXT]);
  let steepest = 0;
  for (let y = 1041; y < 1740; y++) {
    const [a, b, c] = [at(y - 1), at(y), at(y + 1)];
    assert.ok(b[0] >= 300 - 1e-9 && b[0] <= 1117 + 1e-9, `x ${b[0]} at ${y}`);
    assert.ok(Math.abs(a[0] - 2 * b[0] + c[0]) <= 0.1 && Math.abs(a[1] - 2 * b[1] + c[1]) <= 0.1, `kink at ${y}`);
    steepest = Math.max(steepest, Math.abs(c[0] - b[0]));
  }
  assert.ok(steepest <= (2.4 * (1117 - 720)) / (1740 - 1040), `steepest ${steepest}`);
});

/* ---------- the kayak's river: level runs between waterfalls ---------- */
const FALLS = [
  { x: -200, top: 100, bottom: 300 },
  { x: 500, top: 415, bottom: 700 },
  { x: 1200, top: 815, bottom: 1100 }
];
const SHAPE = { fall: 100, run: 90, bend: 100 };

test('ribbon goes over every waterfall it is given, straight down and as wide as asked', () => {
  const { sections: s } = ribbon(FALLS, SHAPE);
  for (const f of FALLS) {
    const inside = s.filter(q => Math.abs(q.x - f.x) < 0.5 && q.y > f.top + 30 && q.y < f.bottom - 30);
    assert.ok(inside.length >= 3, `the fall at ${f.x}`);
    assert.ok(inside.every(q => q.fy > 0.999 && Math.abs(q.h - 100) < 1e-6 && q.lip > 0 && q.base < 0));
  }
  assert.ok(Math.abs(s[0].y - 100) < 1e-9 && Math.abs(s.at(-1).y - 1100) < 1e-9);
});

test('ribbon runs dead level between them, whichever way it goes, foreshortened like a flat river', () => {
  for (const flip of [1, -1]) {
    const { sections: s } = ribbon(
      FALLS.map(f => ({ ...f, x: f.x * flip })),
      SHAPE
    );
    const mid = s.filter(q => Math.abs(q.fx) > 1 - 1e-12);
    assert.ok(mid.length > 10 && mid.every(q => Math.sign(q.fx) === flip));
    assert.ok(mid.every(q => Math.abs(q.bx) < 1e-6 && Math.abs(Math.abs(q.by) - 90 * SIN) < 1e-6));
    // Half way down between the falls it joins.
    assert.ok(mid.every(q => Math.abs(q.y - 357.5) < 1e-6 || Math.abs(q.y - 757.5) < 1e-6));
  }
});

test("ribbon's banks never fold back on themselves, even in the bends", () => {
  const { sections: s } = ribbon(FALLS, SHAPE);
  for (let i = 1; i < s.length; i++) {
    const [a, b] = [s[i - 1], s[i]];
    for (const t of [-1, 1]) {
      const dx = b.x + t * b.bx - (a.x + t * a.bx);
      const dy = b.y + t * b.by - (a.y + t * a.by);
      assert.ok(dx * a.fx + dy * a.fy >= -0.5, `bank ${t} steps back ${(dx * a.fx + dy * a.fy).toFixed(2)} at ${i}`);
    }
    assert.ok(b.tau >= a.tau, `time at ${i}`);
  }
});

test('rideAt carries the kayak from the middle of one run to the middle of the next, over the fall between them', () => {
  const c = ribbon(FALLS, SHAPE);
  for (const [p, x, y] of [
    [0, 150, 357.5],
    [1, 850, 757.5]
  ]) {
    const q = rideAt(c, p);
    assert.ok(Math.hypot(q.x - x, q.y - y) < 1 && q.fx > 0.999 && q.drop < 0.01, `at ${p}: ${q.x} ${q.y}`);
  }
  const way = [...Array(401)].map((_, i) => rideAt(c, i / 400));
  for (let i = 1; i <= 400; i++)
    assert.ok(Math.hypot(way[i].x - way[i - 1].x, way[i].y - way[i - 1].y) < 12, `jumps at ${i}`);
  const falling = way.filter(q => q.drop > 0.9);
  assert.ok(falling.length > 10 && falling.every(q => Math.abs(q.x - 500) < 1 && q.fy > 0.99), 'nose down in the fall');
  // It drifts at the speed of the water, so it gathers speed all the way down.
  const drop = way.filter(q => q.y > 430 && q.y < 690).map(q => q.y);
  for (let i = 2; i < drop.length; i++) assert.ok(drop[i] - drop[i - 1] > drop[i - 1] - drop[i - 2] - 1e-6);
  // Beyond either end it waits there.
  assert.deepEqual(rideAt(c, -1), rideAt(c, 0));
  assert.deepEqual(rideAt(c, 2), rideAt(c, 1));
});

test('settle never leaves the kayak on a waterfall: it goes to whichever side is nearer', () => {
  const c = ribbon(FALLS, SHAPE);
  let before = 0;
  let sides = new Set();
  for (let i = 0; i <= 400; i++) {
    const p = i / 400;
    const q = settle(c, p, 0.6);
    const { y, drop } = rideAt(c, q);
    assert.ok(drop < 0.02, `resting at ${p} it is ${drop} over the edge`);
    assert.ok(q >= before, 'never turns back');
    before = q;
    if (Math.abs(rideAt(c, p).y - 557) < 100) sides.add(Math.sign(y - 557));
    // On the level it stays exactly where it was asked to.
    if (rideAt(c, p).fx > 0.9999) assert.equal(q, p);
  }
  assert.equal(sides.size, 2);
});

test('paddle takes its time to the next step: quick on the level, slower over the fall, and never past it', () => {
  const c = ribbon(FALLS, SHAPE);
  for (const [from, to] of [
    [0, 1],
    [1, 0]
  ]) {
    let at = { p: from, speed: 0 };
    let time = 0;
    let falling = 0;
    while (Math.abs(at.p - to) > 0.05 && time < 10) {
      const next = paddle(c, at, to, 1 / 60);
      assert.ok((next.p - at.p) * (to - from) >= 0 && (to - next.p) * (to - from) >= 0, `at ${next.p}`);
      time += 1 / 60;
      if (rideAt(c, next.p).drop > 0.5) falling += 1 / 60;
      at = next;
    }
    assert.ok(time > 1.1 && time < 2, `${time.toFixed(2)} s from ${from} to ${to}`);
    assert.ok(falling > 0.4 && falling < 0.8, `${falling.toFixed(2)} s of it over the fall`);
  }
});

test('paddle hurries when the scroll runs away from it', () => {
  const c = ribbon(
    [0, 1, 2, 3, 4].map(i => ({ x: 700 * i, top: 400 * i, bottom: 400 * i + 285 })),
    SHAPE
  );
  for (const [slack, most] of [
    [1, 1.7],
    [0.4, 1.1]
  ]) {
    let at = { p: 0, speed: 0 };
    let behind = 0;
    for (let t = 0; t < 4; t += 1 / 60) {
      const to = Math.min(3 * t, 3); // three steps a second
      at = paddle(c, at, to, 1 / 60, slack);
      behind = Math.max(behind, to - at.p);
    }
    assert.ok(behind < most, `${behind.toFixed(2)} steps behind with a slack of ${slack}`);
    assert.ok(Math.abs(at.p - 3) < 0.01, `ends at ${at.p}`);
  }
});

test('a flick carries on to the next step, one at a time, even from a hair short of a step', () => {
  // from: where the drag started, p: where it was let go, push: how much further it would have gone.
  for (const [from, p, push, to] of [
    [1, 1.2, 0.4, 2],
    [0.99998, 1.2, 0.4, 2],
    [1.00002, 0.8, -0.4, 0],
    [1, 1.2, 0, 1], // let go gently: back to the nearest
    [1, 1.4, 3, 2], // however hard, one step
    [0, -0.2, -1, 0],
    [3, 3.1, 1, 3]
  ])
    assert.equal(flickTo(from, p, push, 3), to, `${from} → ${p} + ${push}`);
});

test('stance points the kayak along the water: level on a run, over the edge nose first on a fall', () => {
  const c = ribbon(FALLS, SHAPE);
  const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
  for (let i = 0; i <= 200; i++) {
    const q = rideAt(c, i / 200);
    const { bow, up, side } = stance(q, 0.1);
    for (const v of [bow, up, side]) assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-9);
    for (const [a, b] of [
      [bow, up],
      [bow, side],
      [up, side]
    ])
      assert.ok(Math.abs(dot(a, b)) < 1e-9);
    // A right-handed set, or the model would be drawn mirrored.
    const cross = [bow[1] * up[2] - bow[2] * up[1], bow[2] * up[0] - bow[0] * up[2], bow[0] * up[1] - bow[1] * up[0]];
    assert.ok(dot(cross, side) > 0.999);
  }
  const level = stance(rideAt(c, 0), 0);
  assert.ok(level.bow[0] > 0.999 && level.up[1] > 0.999 && level.side[2] > 0.999, 'seen from its right-hand side');
  const falling = stance({ fx: 0, fy: 1, drop: 1 }, 0);
  assert.ok(falling.bow[1] < -0.95 && falling.up[2] > 0.95, 'nose down, its deck toward us');
});

// How sharp the river is drawn after the given frames (ms each).
const sharpness = (frames, enough = 24) => {
  const pace = pacer();
  return frames.reduce((_, ms) => pace(ms, enough), 1);
};
const times = (n, ms) => Array(n).fill(ms);

// A device whose frames take as long as ms(sharp, t) says, for so many seconds: how sharp it was in each frame, the time
// it lost to frames over 50 ms, and how often the sharpness changed.
const live = (ms, seconds, enough = 24) => {
  const pace = pacer();
  const seen = [];
  let sharp = 1;
  let lost = 0;
  for (let t = 0; t < seconds * 1000;) {
    const took = ms(sharp, t);
    t += took;
    if (took > 50) lost += took;
    seen.push((sharp = pace(took, enough)));
  }
  return { seen, lost, changes: seen.filter((v, i) => i && v !== seen[i - 1]).length };
};

test('a device that keeps up gets the sharp river, whatever single slow moments there are', () => {
  assert.equal(sharpness(times(600, 16.7)), 1);
  assert.equal(sharpness([...times(60, 16.7), 900, ...times(60, 16.7), 900, ...times(60, 16.7)]), 1);
  assert.equal(sharpness([...times(60, 16.7), 6e4, ...times(60, 16.7)]), 1); // back from another tab
});

// A 60 Hz screen, and a chip that needs so many ms for the sharp river: less by the area for a softer one.
const chip = needs => sharp => Math.max(Math.ceil((needs * sharp ** 2) / 16.7), 1) * 16.7;

test('a graphics chip that cannot keep up gets a softer river, in steps, until it does', () => {
  for (const [needs, sharp] of [
    [12, 1],
    [30, 0.64],
    [45, 0.512]
  ]) {
    const { seen, changes } = live(chip(needs), 60);
    const most = seen.filter(v => Math.abs(v - sharp) < 1e-9).length / seen.length;
    assert.ok(most > 0.75, `${needs} ms: ${most.toFixed(2)} of the time ${sharp} as sharp`);
    assert.ok(changes <= 14, `${needs} ms: ${changes} changes in a minute`);
  }
});

test('a device that can only just draw a softer river stays with that one', () => {
  const { seen, changes } = live(sharp => (sharp > 0.7 ? 34 : 16.7), 300);
  assert.ok(changes <= 14, `${changes} changes in five minutes`);
  assert.ok(seen.filter(v => v < 0.7).length > 0.9 * seen.length);
});

test('where even the softest river is far too slow there is none, and it is asked again only now and then', () => {
  // Drawn without a graphics chip, slower the more of it there is; or slow however soft it is.
  for (const [name, ms] of [
    ['by its size', sharp => 16.7 + 600 * sharp ** 2],
    ['at any size', sharp => (sharp ? 140 : 16.7)]
  ]) {
    assert.equal(live(ms, 7).seen.at(-1), 0, name);
    const more = live(ms, 180);
    assert.ok(more.changes <= 16, `${name}: ${more.changes} changes in three minutes`);
    assert.ok(more.lost < 12000, `${name}: ${more.lost} ms lost`);
    assert.ok(more.seen.filter(v => !v).length > 0.95 * more.seen.length, name);
  }
});

test('a device that is busy with something else keeps the river, as sharp as before', () => {
  for (const ms of [45, 100, 150, 600]) {
    const { seen, changes } = live(() => ms, 60);
    assert.equal(seen.at(-1), 1, `${ms} ms`);
    assert.ok(changes <= 4, `${ms} ms: ${changes} changes in a busy minute`);
    // It asks once whether it is the river, for a second at most.
    const without = seen.filter(v => !v).length * ms;
    assert.ok(without <= Math.max(1000, 2 * ms), `${ms} ms: ${without} ms without the river`);
  }
  // Busy, but never the same for long.
  let seed = 7;
  const some = () => 40 + 160 * ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const { seen } = live(some, 120);
  assert.ok(seen.filter(v => v === 1).length > 0.8 * seen.length, 'most of the time');
});

test('a busy spell never costs the river more than a moment, however long it is or whenever it ends', () => {
  for (const ms of [70, 120, 250])
    for (let end = 500; end <= 9000; end += 100) {
      const { seen } = live((sharp, t) => (t < end ? ms : 16.7), 25);
      const without = seen.filter(v => !v).length;
      const name = `${ms} ms a frame until ${end / 1000} s`;
      assert.ok(without * 16.7 < 2500, `${name}: without it for ${without} frames`);
      // Sharp again 10 s later, for good.
      const calm = seen.slice(-Math.floor((25000 - end - 10000) / 16.7));
      assert.ok(calm.length > 300 && calm.every(v => v === 1), `${name}: ${Math.min(...calm)} as sharp`);
    }
});

test('a slow chip is noticed late too: after a busy time, or when it gets more to draw', () => {
  // Softer, but for a try now and then.
  const softer = ({ seen }) => seen.slice(-1800).filter(v => v < 0.7).length > 0.8 * 1800;
  assert.ok(
    softer(live((sharp, t) => (t < 10000 ? 120 : t < 20000 ? 16.7 : chip(30)(sharp)), 70)),
    'after a busy time'
  );
  assert.ok(softer(live((sharp, t) => chip(t < 60000 ? 12 : 30)(sharp), 110)), 'more to draw after a minute');
});

test('a weak chip keeps its softer river through a busy moment', () => {
  for (const needs of [30, 150, 300]) {
    const ms = (sharp, t) => Math.max(chip(needs)(sharp), t > 60000 && t < 63000 ? 100 : 0);
    const { seen } = live(ms, 60);
    const settled = Math.max(...seen.slice(-900));
    // The slowest it gets once the busy moment is over: no worse than before it.
    const after = live(ms, 80).seen.slice(-900);
    assert.ok(Math.max(...after) <= settled + 1e-9, `${needs} ms: ${Math.max(...after)} after, ${settled} before`);
  }
});

test('it does not matter how long the busy time was, or that a slow moment comes along now and then after it', () => {
  assert.equal(sharpness([...times(1200, 100), ...times(2700, 16.7)]), 1, 'two busy minutes');
  const hiccups = Array.from({ length: 3000 }, (_, i) => (i % 60 ? 16.7 : 150));
  assert.equal(sharpness([...times(80, 150), ...hiccups]), 1, 'a hiccup every second');
});

test('a browser that saves power, at 30 pictures a second however soft the river is, gets the sharp one', () => {
  assert.ok(
    live(() => 33.4, 60, 36).seen.every(v => v === 1),
    'a phone, where 30 are enough'
  );
  for (const ms of [33.4, 25]) {
    const { seen, changes } = live(() => ms, 120);
    assert.equal(seen.at(-1), 1, `${ms} ms`);
    assert.ok(changes <= 3 && Math.min(...seen) > 0.6, `${changes} changes, down to ${Math.min(...seen)}`);
  }
  // Also after a busy start.
  assert.equal(sharpness([...times(8, 70), ...times(3000, 33.4)]), 1);
});
