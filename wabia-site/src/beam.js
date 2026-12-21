// Geometry for the home page's river of light. Pure functions (no DOM); see beam.test.js.
// The river is a centre line of points down the page with a half-width at each; where it reaches a key element it is
// pulled onto the element's centre and narrowed to fit behind it (squeeze). Its strands weave across it (weave).

const num = n => Math.round(n * 10) / 10;
const xy = ([x, y]) => `${num(x)} ${num(y)}`;
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// The meander's wavelength: one full swing, side to side and back, every this many px down the page.
export function swing(w, vh) {
  return Math.max(1.8 * w, 1.25 * vh);
}

// The big river's centre line, in page coordinates: a point every `step` px down the page from y = top until it
// reaches bottom. Its centre swings between a quarter and three quarters of the window's width w, so the band (half
// the window wide) reaches one edge, then the other: one full swing every max(1.8w, 1.25 screen heights), which keeps
// its tightest bend over 1.25 band half-widths. It starts on the left at the top of the page, under the logo.
export function meander(w, vh, top, bottom, step = 6) {
  const wave = swing(w, vh);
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

// Smootherstep from 0 (t ≤ 0) to 1 (t ≥ 1): no kink where it starts or ends.
const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (6 * t - 15) + 10));
const WIDEN = 1.3; // the narrowing eases in over this many times the pull's reach, so it narrows before it swings over

// How far above and below a key element the river eases onto it, px: longer for a longer sideways pull.
export function reachFor(pull, vh) {
  return Math.min(Math.max(1.2 * pull, 0.45 * vh), vh);
}

// The river at page row y: [centre x, half-width], from its own x0 and hw there, pulled into the key elements near it.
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

// How much longer the river's crossing is than its width where it slants: √(1 + slope²) at point i of a column of x's
// `step` px apart. Banks set out by the half-width times this keep the river as wide across as it is straight.
export function slant(xs, i, step) {
  const a = Math.max(i - 1, 0);
  const b = Math.min(i + 1, xs.length - 1);
  const slope = b > a ? (xs[b] - xs[a]) / ((b - a) * step) : 0;
  return Math.sqrt(1 + slope * slope);
}

// Path data for the band between two banks (an x per row at ys): down the left bank, back up the right, closed.
// round: the last row ends in a half circle (the river's front while it pours in).
export function band(lefts, rights, ys, round) {
  const n = ys.length;
  if (n < 2) return '';
  let d = `M${xy([lefts[0], ys[0]])}`;
  for (let i = 1; i < n; i++) d += `L${xy([lefts[i], ys[i]])}`;
  const r = num((rights[n - 1] - lefts[n - 1]) / 2);
  d += round ? `A${r} ${r} 0 0 0 ${xy([rights[n - 1], ys[n - 1]])}` : `L${xy([rights[n - 1], ys[n - 1]])}`;
  for (let i = n - 2; i >= 0; i--) d += `L${xy([rights[i], ys[i]])}`;
  return `${d}Z`;
}

// The strands' wavelengths, as shares of the meander's swing: long, so they drift across the river slowly, like
// streaks on water, and all different, so they keep crossing one another.
const WEAVE = [1.9, 1.3, 2.3, 1.1, 1.7, 1.45, 2.05];

// Strand j's place across the river at page row y, as a share of the room it has (−0.85 to 0.85): each weaves from
// bank to bank at its own wavelength, so the blues mix instead of keeping to lanes.
export function weave(y, j, wave) {
  return 0.85 * Math.sin((2 * Math.PI * y) / (WEAVE[j] * wave) + 2.4 * j);
}
