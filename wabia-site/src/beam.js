// Geometry for the home page's river of light. Pure functions (no DOM); see beam.test.js.
// The river is a line of points down the page; its strands are that line moved sideways.

const num = n => Math.round(n * 10) / 10;
const xy = ([x, y]) => `${num(x)} ${num(y)}`;
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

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
    const s = m > 1e-6 ? o / m : o / 2; // a U-turn has no mitre; the meander never turns back
    return [p[0] + (a[0] + b[0]) * s, p[1] + (a[1] + b[1]) * s];
  });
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
