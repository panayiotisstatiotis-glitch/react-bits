// Geometry and timing for the home page's line of light. Pure functions (no DOM); see beam.test.js.
// The line is a route of points on screen. Each point has a time: the scroll position at which the tip reaches it.

const num = n => Math.round(n * 10) / 10;
const xy = ([x, y]) => `${num(x)} ${num(y)}`;
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// Where the tip is for scroll s: k is the last point whose time has come (-1 before the first), f how far the tip has
// gone along the segment after it (0 to 1).
export function progressAt(ats, s) {
  let k = -1;
  while (k + 1 < ats.length && ats[k + 1] <= s) k++;
  if (k < 0 || k === ats.length - 1) return { k, f: 0 };
  return { k, f: (s - ats[k]) / (ats[k + 1] - ats[k]) };
}

// Times for points in normal page flow come from when each point crosses the tip's line on screen, so a horizontal
// run would be drawn in an instant. Each run between two flow points gets k × its length of scroll instead, taken half
// from before and half after, at most `lead` before (the corner is still below the tip then) and `lag` after (the run
// has scrolled above it); then no time may come before the one ahead of it.
export function spreadAt(points, ats, flow, { k = 0.5, lead = Infinity, lag = Infinity } = {}) {
  const out = [...ats];
  for (let i = 0; i + 1 < points.length; i++) {
    const dx = Math.abs(points[i + 1][0] - points[i][0]);
    if (!flow[i] || !flow[i + 1] || dx <= Math.abs(points[i + 1][1] - points[i][1])) continue;
    out[i] -= Math.min((k * dx) / 2, lead);
    out[i + 1] += Math.min((k * dx) / 2, lag);
  }
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1]);
  return out;
}

// The polyline moved o px to the right of its direction of travel, mitred at the corners (so a right-angle turn stays
// square and parallel strands never cross).
export function shifted(pts, o) {
  const n = pts.slice(1).map((p, i) => {
    const l = dist(pts[i], p);
    return [-(p[1] - pts[i][1]) / l, (p[0] - pts[i][0]) / l];
  });
  return pts.map((p, i) => {
    const a = n[Math.max(i - 1, 0)];
    const b = n[Math.min(i, n.length - 1)];
    const m = 1 + a[0] * b[0] + a[1] * b[1];
    const s = m > 1e-6 ? o / m : o / 2; // a U-turn has no mitre; shouldn't happen on this route
    return [p[0] + (a[0] + b[0]) * s, p[1] + (a[1] + b[1]) * s];
  });
}

// The drawn line up to the tip (k, f from progressAt), corners rounded with radius r (less where a segment is short),
// as SVG path data; the tip's point; and the last `hot` px before the tip as a separate path (the bright head).
// shift moves the line sideways (a strand of the river); reverse draws d from the tip back to the start, so a dash
// pattern on it is measured from the tip.
export function beamPath(points, k, f, { r = 14, hot = 0, shift = 0, reverse = false } = {}) {
  if (k < 0) return { d: '', tip: null, tail: '' };
  const raw = points.slice(0, k + 1);
  if (f > 0 && k + 1 < points.length) raw.push(lerp(points[k], points[k + 1], f));
  let pts = raw.filter((p, i) => i === 0 || dist(raw[i - 1], p) > 0.01);
  if (shift && pts.length > 1) pts = shifted(pts, shift);
  const tip = pts[pts.length - 1];

  // Pieces in drawing order, each with its length: straight lines, and quadratic corners through the corner point.
  const parts = [];
  let at = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    const next = pts[i + 1];
    if (!next || !r) {
      parts.push({ to: p, len: dist(at, p) });
      at = p;
      continue;
    }
    const lin = dist(pts[i - 1], p);
    const lout = dist(p, next);
    // A shifted line turns on a wider or tighter radius (outside or inside of the turn), so it stays parallel.
    const turn = ((p[0] - pts[i - 1][0]) * (next[1] - p[1]) - (p[1] - pts[i - 1][1]) * (next[0] - p[0])) / (lin * lout);
    const rc = Math.min(Math.max(r - shift * turn, 0), lin / 2, lout / 2);
    const a = lerp(p, pts[i - 1], rc / lin);
    const b = lerp(p, next, rc / lout);
    parts.push({ to: a, len: dist(at, a) });
    // A curve's length: halfway between its chord and its control polygon (close enough for a 14px corner).
    parts.push({ c: p, to: b, len: (dist(a, b) + 2 * rc) / 2 });
    at = b;
  }
  const draw = (from, list) =>
    `M${xy(from)}` + list.map(q => (q.c ? `Q${xy(q.c)} ${xy(q.to)}` : `L${xy(q.to)}`)).join('');
  // Backwards: each piece ends where the one before it ended (the first at the start); curves keep their corner.
  const back = () =>
    `M${xy(tip)}` +
    parts
      .map((q, i) => {
        const to = xy(i ? parts[i - 1].to : pts[0]);
        return q.c ? `Q${xy(q.c)} ${to}` : `L${to}`;
      })
      .reverse()
      .join('');
  const d = pts.length === 1 ? `M${xy(tip)}` : reverse ? back() : draw(pts[0], parts);

  // The hot tail: walk back from the tip. A cut inside a curve keeps the whole curve.
  let tail = '';
  if (hot > 0) {
    let left = hot;
    let i = parts.length - 1;
    for (; i >= 0 && left > parts[i].len; i--) left -= parts[i].len;
    if (i < 0) tail = d;
    else {
      const from = i === 0 ? pts[0] : parts[i - 1].to;
      const q = parts[i];
      tail = q.c ? draw(from, parts.slice(i)) : draw(lerp(q.to, from, left / q.len), parts.slice(i));
    }
  }
  return { d, tip, tail };
}

// The river: the route's anchors as a dense line (points about `step` px apart) up to the front (k, f from progressAt).
// Corners become bends of radius r (less where a run is short; none where the route runs straight on). Runs wave in
// toward the middle of the window (w is its width) or, across the page, up: from their lane at one end, out to amp
// px and back every `wave` px, eased back to the lane at the other end. The waves start at the run's upstream anchor,
// or at its downstream one when only that one is in a held stage (held[i]), so they stay put while it is held.
// straight[i] keeps the run from anchor i straight. Anchors before `from` only shape its bend. Each anchor sits in the
// middle of its bend, and the front at fraction f between anchors k and k + 1. The line up to the front depends only on
// the anchors up to k + 2 (more where some repeat), so it never changes shape as the front moves.
export function riverTo(points, k, f, opts = {}) {
  const { r = 0, wave = Infinity, amp = 0, straight = [], held = [], w = Infinity, step = 6, from = 0 } = opts;
  if (k < 0 || !points.length) return [];
  // Distinct anchors: a held stage repeats its point once for each hold.
  const P = [];
  const H = [];
  const S = [];
  const at = points.map((p, i) => {
    if (!P.length || dist(P[P.length - 1], p) > 0.01) {
      if (P.length) S.push(!!straight[i - 1]);
      P.push(p);
      H.push(!!held[i]);
    } else if (held[i]) H[H.length - 1] = true;
    return P.length - 1;
  });
  const n = P.length;
  const last = points.length - 1;
  const K = at[Math.min(k, last)];
  const end = Math.min(K + 1, n - 1);
  const F = Math.min(at[Math.min(from, last)], K);
  const len = [];
  const u = [];
  for (let j = 0; j <= end && j + 1 < n; j++) {
    len[j] = dist(P[j], P[j + 1]);
    u[j] = [(P[j + 1][0] - P[j][0]) / len[j], (P[j + 1][1] - P[j][1]) / len[j]];
  }
  const R = [];
  for (let j = F; j <= end; j++) {
    const [a, b] = [u[j - 1], u[j]];
    const on = !r || !a || !b || (Math.abs(a[0] * b[1] - a[1] * b[0]) < 1e-3 && a[0] * b[0] + a[1] * b[1] > 0);
    R[j] = on ? 0 : Math.min(r, len[j - 1] / 2, len[j] / 2);
  }

  const line = [];
  const mid = [];
  for (let j = F; j <= end; j++) {
    const c = P[j];
    if (!R[j]) {
      mid[j] = line.length;
      line.push(c);
    } else {
      // A quadratic through the corner, an even number of steps so its middle is a point of the line.
      const a = [c[0] - R[j] * u[j - 1][0], c[1] - R[j] * u[j - 1][1]];
      const b = [c[0] + R[j] * u[j][0], c[1] + R[j] * u[j][1]];
      const m = 2 * Math.max(1, Math.ceil((dist(a, b) + 2 * R[j]) / (4 * step)));
      for (let i = 0; i <= m; i++) {
        const t = i / m;
        const v = 1 - t;
        line.push([v * v * a[0] + 2 * v * t * c[0] + t * t * b[0], v * v * a[1] + 2 * v * t * c[1] + t * t * b[1]]);
      }
      mid[j] = line.length - 1 - m / 2;
    }
    if (j === end) break;

    // The run to the next anchor, between the two bends.
    const d = u[j];
    const o = [c[0] + R[j] * d[0], c[1] + R[j] * d[1]];
    const run = len[j] - R[j] - R[j + 1];
    const m = Math.max(1, Math.ceil(run / step));
    const waves = !S[j] && amp > 0 && wave < Infinity;
    let side = [-d[1], d[0]];
    const flip = Math.abs(d[1]) >= Math.abs(d[0]) ? (w / 2 - (c[0] + P[j + 1][0]) / 2) * side[0] < 0 : side[1] > 0;
    if (flip) side = [-side[0], -side[1]];
    const back = H[j + 1] && !H[j];
    for (let i = 1; i < m; i++) {
      const s = (i * run) / m;
      let off = 0;
      if (waves) {
        const q = back ? run - s : s;
        const e = Math.min(1, (run - q) / (wave / 2));
        off = ((amp * (1 - Math.cos((2 * Math.PI * q) / wave))) / 2) * e * e * (3 - 2 * e);
      }
      line.push([o[0] + s * d[0] + off * side[0], o[1] + s * d[1] + off * side[1]]);
    }
  }

  // The front: at an anchor's middle, or f of the way (along the line) to the next one.
  const a = mid[K];
  if (K === end || f <= 0 || at[Math.min(k + 1, last)] === K) return line.slice(0, a + 1);
  const b = mid[K + 1];
  let total = 0;
  for (let i = a; i < b; i++) total += dist(line[i], line[i + 1]);
  let left = f * total;
  for (let i = a; i < b; i++) {
    const l = dist(line[i], line[i + 1]);
    if (l >= left) return [...line.slice(0, i + 1), lerp(line[i], line[i + 1], l ? left / l : 0)];
    left -= l;
  }
  return line.slice(0, b + 1);
}

// How far along segment a→b (0 to 1) it first enters box r ({ left, right, top, bottom }); Infinity if it misses.
// The line lights each element as it reaches it.
export function tEnter(a, b, r) {
  let t0 = 0;
  let t1 = 1;
  for (const [p, d, lo, hi] of [
    [a[0], b[0] - a[0], r.left, r.right],
    [a[1], b[1] - a[1], r.top, r.bottom]
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (p < lo || p > hi) return Infinity;
      continue;
    }
    let u = (lo - p) / d;
    let v = (hi - p) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u);
    t1 = Math.min(t1, v);
    if (t0 > t1) return Infinity;
  }
  return t0;
}

// The big river's centre line, in page coordinates: a point every `step` px down the page from y = top until it
// reaches bottom. Its centre swings between a quarter and three quarters of the window's width w, so the band (half
// the window wide) reaches one edge, then the other: one full swing every max(1.8w, 1.25 screen heights), which keeps
// its tightest bend over 1.25 band half-widths. It starts on the left at the top of the page, under the logo.
export function meander(w, vh, top, bottom, step = 6) {
  const wave = Math.max(1.8 * w, 1.25 * vh);
  const pts = [];
  for (let i = 0; ; i++) {
    const y = top + i * step;
    pts.push([w / 2 - (w / 4) * Math.cos((2 * Math.PI * y) / wave), y]);
    if (y >= bottom) return pts;
  }
}

// How far along the line each of its points is.
export function lengths(pts) {
  const out = [0];
  for (let i = 1; i < pts.length; i++) out.push(out[i - 1] + dist(pts[i - 1], pts[i]));
  return out;
}

// Path data for points i0 to i1 of a line (cum: its lengths), started at the last whole `period` along the line at or
// before point i0, so a dash pattern of that period stays put on the line wherever the slice starts. Period 0: from i0.
export function sliceFrom(pts, cum, i0, i1, period) {
  let a = i0;
  let from = pts[i0];
  if (period > 0) {
    const at = Math.floor(cum[i0] / period + 1e-9) * period;
    while (a > 0 && cum[a] > at) a--;
    from = cum[a] < at ? lerp(pts[a], pts[a + 1], (at - cum[a]) / (cum[a + 1] - cum[a])) : pts[a];
  }
  let d = `M${xy(from)}`;
  for (let i = a + 1; i <= i1; i++) d += `L${xy(pts[i])}`;
  return d;
}
