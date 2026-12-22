// Geometry for the home page's river. Pure functions (no DOM, no WebGL); see river.test.js. Units: CSS px and seconds.
// The river comes down the page like a mountain stream seen from the front and a little above: along a terrace it runs
// sideways, at the edge it goes over in a waterfall, and along the next terrace it runs back the other way.
// It is described by sections, one bank to the other, in the order the water passes them:
//   x, y       the middle of the section
//   bx, by     from there to the bank on the right of the screen (the other bank is the opposite way)
//   h          half its width across the flow, as seen
//   fx, fy     which way the water goes on the screen (a unit vector)
//   tau        how long the water has taken to get there: patterns laid along tau move at the water's own speed
//   lip, base  px past the lip and the base of the nearest waterfall (negative: not there yet)

// How far the view looks down (35° below level): flat ground is this much shorter down the screen than across.
export const SIN = 0.574;
const SPEED = 110; // px a second along the runs
const LIP_SPEED = 130; // going over the edge
const BASE_SPEED = 400; // hitting the pool after a fall of 380px

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const lerp = (a, b, t) => a + (b - a) * t;
// Smootherstep from 0 (t ≤ 0) to 1 (t ≥ 1), no kink where it starts or ends, and its slope as a share of its steepest.
const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (6 * t - 15) + 10));
const bell = t => (t <= 0 || t >= 1 ? 0 : 16 * t * t * (1 - t) * (1 - t));

// Seconds to fall d px, speeding up all the way.
const PULL = (BASE_SPEED ** 2 - LIP_SPEED ** 2) / (2 * 380);
const fallTime = d => (Math.sqrt(LIP_SPEED ** 2 + 2 * PULL * d) - LIP_SPEED) / PULL;

// The terraces for a window w wide and vh tall: how much of the page each run and each fall takes. The river starts at
// page row `first`, on the left or the right. edge: the row where it has to be on the left, at the edge of a fall; its
// terraces stretch or shrink a little to fit.
export function terraces(w, vh, { first = 40, right = false, edge } = {}) {
  let run = clamp(0.23 * w, 110, 380);
  let fall = clamp(0.42 * vh, 230, 420);
  if (edge) {
    // An odd number of falls (right, left, ..., right), then the run that ends on the left.
    const n = Math.max(2 * Math.round(((edge - first - run) / (run + fall) - 1) / 2) + 1, 1);
    const k = (edge - first) / (n * (run + fall) + run);
    run *= k;
    fall *= k;
  }
  // How long the water has run by each 64th of a run.
  const times = [0];
  for (let i = 1; i <= 64; i++) {
    const slope = (bell((i - 0.5) / 64) * 1.875 * (w / 2)) / run;
    times.push(times[i - 1] + (Math.hypot(1, slope) * run) / 64 / SPEED);
  }
  return { w, first, right, run, fall, times, cycle: times[64] + fallTime(fall) };
}

// The river at page row y where nothing narrows it: its middle x, half-width h across the flow, tau, lip and base.
// Waterfalls are half the window wide and take turns: right, left, right... lip and base look back to the last fall up
// to the middle of a run, then ahead to the next (ahead says which, on the middle itself).
export function stream(p, y, ahead) {
  const { w, first, right, run, fall, times, cycle } = p;
  const k = Math.floor((y - first) / (run + fall));
  const u = y - first - k * (run + fall);
  const t = Math.min(u / run, 1);
  const side = n => (!(n % 2) === right ? 0.25 : 0.75) * w;
  const x = lerp(side(k - 1), side(k), ease(t));
  // Across a run a row is longer than half the window: up to 0.38 of it each way, but never out of the window.
  const half = Math.min(w * (0.25 + 0.13 * bell(t)), x, w - x);
  const slope = ((side(k) - side(k - 1)) * 1.875 * bell(t)) / run;
  const i = Math.min(Math.floor(t * 64), 63);
  const tau = k * cycle + (u < run ? lerp(times[i], times[i + 1], t * 64 - i) : times[64] + fallTime(u - run));
  const lip = (ahead ?? t >= 0.5) ? u - run : u + fall;
  return { x, h: half / Math.hypot(1, slope), tau, lip, base: lip - fall };
}

const WIDEN = 1.3; // the narrowing eases in over this many times the pull's reach, so it narrows before it swings over

// How far above and below a key element the river eases onto it, px: longer for a longer sideways pull.
export function reachFor(pull, vh) {
  return clamp(1.2 * pull, 0.45 * vh, vh);
}

// The river at page row y: [middle x, half-width], from its own x0 and hw there, pulled into the key elements near it.
// gorges: { top, bottom, cx, half, s, reach }, in page px; s is how much the element shows (0..1). In an element's
// rows the river sits on its centre, as narrow as fits behind it (an element wider than the river only moves it).
// Each element pulls by w (how much it shows × how near it is); the pulls join (1 − Π(1 − w)) and head for a blend of
// the elements' targets weighted (w / (1 − w))^⅔, so inside an element's own rows it wins outright, whatever is near,
// and between two elements the river crosses over evenly (at most twice the average slope) rather than all at once.
export function squeeze(x0, hw, y, gorges) {
  let keepX = 1;
  let keepH = 1;
  let sumX = 0;
  let wX = 0;
  let sumH = 0;
  let wH = 0;
  for (const g of gorges) {
    const d = y < g.top ? g.top - y : y > g.bottom ? y - g.bottom : 0;
    const px = g.s * ease(1 - d / g.reach);
    const ph = g.s * ease(1 - d / (WIDEN * g.reach));
    keepX *= 1 - px;
    keepH *= 1 - ph;
    const bx = (px / (1 - px + 1e-9)) ** (2 / 3);
    const bh = (ph / (1 - ph + 1e-9)) ** (2 / 3);
    sumX += bx * g.cx;
    wX += bx;
    sumH += bh * Math.min(hw, 0.9 * g.half);
    wH += bh;
  }
  return [wX > 0 ? x0 + (1 - keepX) * (sumX / wX - x0) : x0, wH > 0 ? hw + (1 - keepH) * (sumH / wH - hw) : hw];
}

// The river's sections from page row `from` to `to`, a level row every `step` px of the page, narrowed into gorges. A
// row that crosses a slanted river is longer than the river is wide by √(1 + slope²), so its banks keep their distance.
export function rows(p, from, to, step, gorges) {
  const out = [];
  const add = (y, ahead) => {
    const s = stream(p, y, ahead);
    [s.x, s.h] = squeeze(s.x, s.h, y, gorges);
    s.y = y;
    out.push(s);
  };
  // Half way along each run the nearest fall changes: two rows on one line, so nothing blends the two.
  const cycle = p.run + p.fall;
  const mid = p.first + p.run / 2;
  let k = Math.ceil((Math.floor(from / step) * step - mid) / cycle);
  const last = Math.ceil(to / step);
  for (let i = Math.floor(from / step); i <= last; i++) {
    for (; mid + k * cycle <= i * step; k++) {
      add(mid + k * cycle, false);
      add(mid + k * cycle, true);
    }
    if (mid + (k - 1) * cycle !== i * step) add(i * step);
  }
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(i - 1, 0)];
    const b = out[Math.min(i + 1, out.length - 1)];
    const slope = (b.x - a.x) / (b.y - a.y);
    const k = Math.hypot(1, slope);
    const s = out[i];
    s.bx = s.h * k;
    s.by = 0;
    s.fx = slope / k;
    s.fy = 1 / k;
  }
  return out;
}

// A river over the given waterfalls ({ x, top, bottom }, in order), running dead level from each to the next, either
// way. shape: half-widths on the falls and on the runs, and how wide its bends turn (all seen from above, so a run is
// SIN as thick on the screen). Each section is square across the water. Returns { sections, mids, drops }: the times
// (tau) the water passes the middle of each run, and the lip and the base of each fall.
export function ribbon(falls, { fall, run, bend }) {
  const out = [];
  const mids = [];
  const drops = [];
  let tau = 0;
  // One section at (x, y), heading (tx, tz) seen from above (z: toward the viewer).
  const add = (x, y, tx, tz, half, lip, base) => {
    const n = Math.hypot(tx, tz);
    const fy = (tz / n) * SIN;
    const f = Math.hypot(tx / n, fy);
    const bx = (tz / n) * half;
    const by = (-tx / n) * half * SIN;
    out.push({ x, y, bx, by, h: Math.hypot(bx, by), fx: tx / n / f, fy: fy / f, tau, lip, base });
  };
  falls.forEach((f, i) => {
    const height = f.bottom - f.top;
    const start = tau;
    const steps = Math.max(Math.ceil(height / 12), 2);
    for (let j = 0; j <= steps; j++) {
      const d = (height * j) / steps;
      tau = start + fallTime(d);
      add(f.x, f.top + d, 0, 1, fall, d, d - height);
    }
    drops.push([start, tau]);
    const g = falls[i + 1];
    if (!g) return;
    // Along to the next: a bend out of the pool, a level run, a bend to the edge.
    const way = Math.sign(g.x - f.x) || 1;
    const drop = (g.top - f.bottom) / 2;
    const rx = Math.min(bend, Math.abs(g.x - f.x) / 2);
    const straight = Math.abs(g.x - f.x) - 2 * rx;
    const arc = (Math.PI / 4) * (rx + drop / SIN);
    const total = 2 * arc + straight;
    const next = g.bottom - g.top;
    const at = d => {
      if (d < arc || d > arc + straight) {
        const out1 = d < arc;
        const a = (((out1 ? d : total - d) / arc) * Math.PI) / 2;
        const x = rx * (1 - Math.cos(a));
        const y = drop * Math.sin(a);
        const half = lerp(fall, run, ease(a / (Math.PI / 2)));
        const heading = [way * rx * Math.sin(a), (drop / SIN) * Math.cos(a), half];
        return out1 ? [f.x + way * x, f.bottom + y, ...heading] : [g.x - way * x, g.top - y, ...heading];
      }
      return [f.x + way * (rx + d - arc), f.bottom + drop, way, 0, run];
    };
    const n = Math.ceil(total / 24) * 2; // even: the middle is a section
    const from = tau;
    mids.push(from + total / 2 / SPEED);
    for (let j = 1; j < n; j++) {
      const d = (total * j) / n;
      tau = from + d / SPEED;
      const sides = j < n / 2 ? [0] : j > n / 2 ? [1] : [0, 1];
      for (const ahead of sides) add(...at(d), ahead ? d - total : height + d, ahead ? d - total - next : d);
    }
    tau = from + total / SPEED;
  });
  return { sections: out, mids, drops };
}

const nth = (list, i) => list[clamp(i, 0, list.length - 1)];

// Where something carried by the water is at p: on the middle of the first run at 0, of the next at 1, and so on,
// drifting at the water's speed in between. { x, y }, the way it heads (fx, fy on the screen) and how steeply it is
// falling (drop: 0 on the level, 1 on a waterfall).
export function rideAt({ sections, mids }, p) {
  const at = clamp(p, 0, mids.length - 1);
  const k = Math.floor(at);
  const tau = lerp(mids[k], nth(mids, k + 1), at - k);
  let lo = 0;
  let hi = sections.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (sections[m].tau <= tau) lo = m;
    else hi = m;
  }
  const [a, b] = [sections[lo], sections[hi]];
  const f = b.tau > a.tau ? (tau - a.tau) / (b.tau - a.tau) : 0;
  const mix = key => lerp(a[key], b[key], f);
  const n = Math.hypot(mix('fx'), mix('fy'));
  const falling = s => ease((s.lip + 40) / 60) * (1 - ease((s.base + 20) / 50));
  return { x: mix('x'), y: mix('y'), fx: mix('fx') / n, fy: mix('fy') / n, drop: lerp(falling(a), falling(b), f) };
}

// p, unless that would leave it hanging on a waterfall (or within `clear` seconds of one): then the nearer side.
export function settle({ mids, drops }, p, clear) {
  const k = clamp(Math.floor(p), 0, mids.length - 2);
  if (mids.length < 2) return p;
  const [lip, base] = drops[k + 1];
  const pAt = tau => k + (tau - mids[k]) / (mids[k + 1] - mids[k]);
  const [before, after] = [pAt(lip - clear), pAt(base + clear)];
  return p <= before || p >= after ? p : p < (before + after) / 2 ? before : after;
}

// The next dt seconds of its way to `to` from where it is ({ p, speed }, speed in steps a second). It moves like something
// with weight (a critically damped spring), but only as fast as someone could paddle: 8 times the speed of the water on
// the level, 2.2 times over a fall. More than `slack` steps behind, it hurries.
export function paddle(course, { p, speed }, to, dt, slack = 1) {
  const { mids } = course;
  const k = clamp(Math.floor(p), 0, mids.length - 2);
  const off = p - to;
  const hurry = (1 + 3 * Math.max(Math.abs(off) - slack, 0)) ** 2;
  const most = (hurry * lerp(8, 2.2, rideAt(course, p).drop)) / (mids[k + 1] - mids[k]);
  const pull = clamp(5.5 + 16 * (Math.abs(off) - 0.3), 5.5, 12);
  const c = speed + pull * off;
  const fade = Math.exp(-pull * dt);
  const next = to + (off + c * dt) * fade;
  return {
    p: p + clamp(next - p, -most * dt, most * dt),
    speed: clamp((speed - c * pull * dt) * fade, -most, most)
  };
}

// The step a drag ends on: dragged from `from` and let go at p, with a flick that adds `push` steps. One step at a time.
export function flickTo(from, p, push, last) {
  const near = Math.round(from);
  return clamp(Math.round(p + push), Math.max(near - 1, 0), Math.min(near + 1, last));
}

// Which way it lies there: its bow, up and right-hand axes in the world (x right, y up, z toward the viewer), leaning
// `roll` radians to its right. Over a fall it noses down, its deck toward the viewer.
export function stance({ fx, fy, drop }, roll) {
  const n = Math.hypot(fx, fy / SIN);
  const [gx, gz] = [fx / n, fy / SIN / n];
  const [c, s] = [Math.cos(1.45 * drop), Math.sin(1.45 * drop)];
  const bow = [c * gx, -s, c * gz];
  const up = [s * gx, c, s * gz];
  const side = [-gz, 0, gx];
  const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
  return { bow, up: up.map((v, i) => cr * v + sr * side[i]), side: side.map((v, i) => cr * v - sr * up[i]) };
}

// How sharp to draw the river on this device, told how long each frame took (ms) and how long is good enough: 1, less in
// steps while it cannot keep up, and 0 (no river) if even the softest picture is far too much for it. One slow moment, or
// a while in another tab, does not count. After a while without falling behind it goes back up a step, and waits twice
// as long each time that turns out to be too much.
// If softer is no faster, nor no river at all where frames are very slow, then it is not the river that is slow: the
// device is busy, or its browser saves power and draws 30 pictures a second at most. Then the river is as it was.
export function pacer() {
  const [SOFTEST, NONE] = [5, 6]; // steps down: 0.8 as sharp each, then no river
  let step = 0;
  let late = 0; // ms, less what it has made up since
  let fine = 0; // ms it was not late, since the last step
  let all = [0, 0]; // ms and frames since the last step
  let slow = [0, 0]; // and since it fell behind
  let [from, was] = [0, Infinity]; // the step where it fell behind, and ms a frame before the last step down
  let pace = 0; // ms a frame may take, once the river turned out not to be what is slow
  let wait = 3000;
  let wentUp = false;
  let [last, away] = [0, 1000]; // the step before there was no river, and ms until it is tried again
  const go = to => {
    if (to > step && wentUp) wait *= 2;
    if (to <= step) was = Infinity;
    if (to === NONE) last = step;
    wentUp = to < step;
    step = to;
    late = fine = 0;
    all = [0, 0];
    slow = [0, 0];
  };
  return (ms, enough) => {
    late = Math.min(Math.max(late + Math.min(ms - Math.max(enough, pace), 300), 0), 500);
    all = [all[0] + ms, all[1] + 1];
    slow = late ? [slow[0] + ms, slow[1] + 1] : [0, 0];
    if (!late) {
      fine += ms;
      if (step < NONE) was = Infinity;
    }
    const [time, frames] = step === NONE ? all : slow;
    const usual = time / frames;
    const helped = usual < (step === NONE ? 0.5 : 0.75) * was;
    if (step === NONE ? time > 600 && !helped : late > 400) {
      if (was === Infinity) from = step;
      if (helped) was = usual;
      if (helped && step < SOFTEST) go(Math.min(step + (wentUp ? 1 : 2), SOFTEST));
      else if (step < NONE && usual > 50) go(NONE);
      else {
        pace = 1.25 * usual;
        go(helped ? step : from);
      }
    } else if (step === NONE && fine > away) {
      // It may only seem to have helped, if a busy moment ended just then. So the first try is soon.
      away *= 4;
      go(last);
    } else if (step < NONE && fine > wait) {
      away = 1000;
      if (all[0] / all[1] < 0.7 * pace) pace = 0; // the busy time is over
      go(Math.max(step - 1, 0));
    }
    return step === NONE ? 0 : 0.8 ** step;
  };
}

// The kayak's ride from step to step: Process.jsx keeps it, River.jsx draws it. p: 0 on the water above the first card, 1
// above the second, and so on. course: what it follows (a ribbon, px from the corner of the element `on`, seen only
// inside the element `stage`), over falls `fall` px wide each way. length: the kayak's, px. ends: the page x where its
// river comes in and where it leaves.
export const ride = { p: 0 };
