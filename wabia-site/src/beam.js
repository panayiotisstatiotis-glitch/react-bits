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
function shifted(pts, o) {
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
    if (!next) {
      parts.push({ to: p, len: dist(at, p) });
      break;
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
