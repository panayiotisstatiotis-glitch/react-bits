// The kayak in the Process section and its paddler, as triangles (drawn by riverGL.js; see kayak.test.js). One unit is
// the length of the hull; x points to the bow, y up, z to the paddler's right; y = 0 is the waterline.
// Each point: position, normal, colour (linear), the bone that moves it, how glossy it is.
export const FLOATS = 11;

const LIME = [0.479, 0.887, 0.047]; // #b8f23d: stands out on the blue water
const WHITE = [0.9, 0.92, 0.95];
const BLACK = [0.012, 0.014, 0.02];
const VEST = [0.02, 0.06, 0.19];
const SUIT = [0.03, 0.034, 0.045];
const SKIN = [0.42, 0.22, 0.13];

// Bones: 0 hull, 1 torso, 2 head, 3-4 right arm (upper, lower), 5-6 left arm, 7 paddle and hands.
const SHOULDER = 0.066;
const GRIP = 0.15;
const ARM = 0.13; // each half of an arm

export function kayak() {
  const out = [];
  const indices = [];

  // A skin over rings of points: rings[i][j], closed around j (and along i if `loop`). colour: one, or by [x, y, z].
  const skin = (rings, { colour, bone = 0, gloss = 0.2, loop = false }) => {
    const first = out.length;
    const n = rings[0].length;
    const m = rings.length;
    const points = rings.flat();
    const normals = points.map(() => [0, 0, 0]);
    const tris = [];
    for (let i = 0; i < (loop ? m : m - 1); i++)
      for (let j = 0; j < n; j++) {
        const [a, b] = [i * n + j, i * n + ((j + 1) % n)];
        const [c, d] = [((i + 1) % m) * n + j, ((i + 1) % m) * n + ((j + 1) % n)];
        tris.push([a, b, c], [b, d, c]);
      }
    let volume = 0;
    for (const t of tris) {
      const [a, b, c] = t.map(i => points[i]);
      const [u, v] = [b, c].map(q => q.map((k, i) => k - a[i]));
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      volume += cross[0] * a[0] + cross[1] * a[1] + cross[2] * a[2];
      for (const i of t) cross.forEach((k, q) => (normals[i][q] += k));
    }
    const way = Math.sign(volume) || 1; // turned inside out if it was wound the other way
    points.forEach((p, i) => {
      const len = Math.hypot(...normals[i]);
      const normal = len > 1e-12 ? normals[i].map(k => (way * k) / len) : [0, 1, 0];
      out.push([...p, ...normal, ...(typeof colour === 'function' ? colour(p) : colour), bone, gloss]);
    });
    tris.forEach(t => indices.push(...t.map(i => i + first)));
  };
  const ring = (n, f) => Array.from({ length: n }, (_, j) => f((j / n) * 2 * Math.PI));
  // A tube along y with the given [y, radius x, radius z] profile.
  const tube = (profile, n, opts) =>
    skin(
      profile.map(([y, rx, rz = rx]) => ring(n, a => [rx * Math.cos(a), y, rz * Math.sin(a)])),
      opts
    );
  const ball = ([x, y, z], [rx, ry, rz], opts) =>
    skin(
      Array.from({ length: 9 }, (_, i) => {
        const b = (i / 8 - 0.5) * Math.PI * 0.998;
        return ring(12, a => [
          x + rx * Math.cos(b) * Math.cos(a),
          y + ry * Math.sin(b),
          z + rz * Math.cos(b) * Math.sin(a)
        ]);
      }),
      opts
    );

  // The hull: fine ends swept up out of the water, a round bottom, a deck with a ridge.
  const beam = x => 0.098 * (1 - Math.abs(2 * x) ** 2.3) ** 0.85 + 0.0015;
  const sheer = x => 0.032 + 0.05 * Math.abs(2 * x) ** 2.6; // where the hull meets the deck
  const keel = x => -0.05 + 0.1 * Math.abs(2 * x) ** 3.2;
  const deck = x => sheer(x) + 0.034 * (1 - Math.abs(2 * x) ** 2.4) + 0.004;
  skin(
    Array.from({ length: 41 }, (_, i) => {
      const x = Math.sin((i / 40 - 0.5) * Math.PI) / 2;
      return ring(20, a => {
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const y =
          s < 0 ? sheer(x) - (sheer(x) - keel(x)) * Math.abs(s) ** 1.25 : sheer(x) + (deck(x) - sheer(x)) * s ** 1.4;
        return [x, y, beam(x) * Math.sign(c) * Math.abs(c) ** 0.8];
      });
    }),
    {
      gloss: 1,
      // A white line where the hull meets the deck, black tips to the bow and the stern.
      colour: ([x, y]) => (Math.abs(x) > 0.452 ? BLACK : Math.abs(y - sheer(x)) < 0.004 ? WHITE : LIME)
    }
  );
  // The cockpit: its rim, and the spray deck stretched from there to the paddler's waist.
  const RIM = [0.13, 0.062];
  skin(
    ring(28, a =>
      ring(8, b => {
        const r = 0.0085 * Math.cos(b);
        return [
          (RIM[0] + r) * Math.cos(a) + 0.02,
          deck(0.02 + RIM[0] * Math.cos(a)) + 0.006 + 0.0085 * Math.sin(b),
          (RIM[1] + r) * Math.sin(a)
        ];
      })
    ),
    { colour: BLACK, gloss: 0.6, loop: true }
  );
  skin(
    [0, 0.35, 0.7, 1].map(t =>
      ring(24, a => [
        (RIM[0] * (1 - t) + 0.046 * t) * Math.cos(a) + 0.02 * (1 - t),
        deck(0) + 0.006 + 0.045 * t * t,
        (RIM[1] * (1 - t) + 0.052 * t) * Math.sin(a)
      ])
    ),
    { colour: BLACK, gloss: 0.35 }
  );

  // The paddler: a buoyancy vest over a dark suit, a helmet.
  tube(
    [
      [0.1, 0.044, 0.05],
      [0.13, 0.05, 0.056],
      [0.17, 0.054, 0.062],
      [0.205, 0.05, 0.062],
      [0.226, 0.038, 0.048],
      [0.236, 0.02, 0.022],
      [0.255, 0.017, 0.018]
    ],
    18,
    { bone: 1, gloss: 0.15, colour: ([, y]) => (y > 0.23 ? SKIN : y > 0.158 && y < 0.18 ? LIME : VEST) }
  );
  ball([0.006, 0.285, 0], [0.035, 0.041, 0.032], { bone: 2, gloss: 0.4, colour: SKIN });
  ball([-0.002, 0.297, 0], [0.041, 0.036, 0.038], { bone: 2, gloss: 1, colour: WHITE });
  for (const [bone, r0, r1, colour] of [
    [3, 0.019, 0.0155, SUIT],
    [4, 0.0155, 0.011, SUIT],
    [5, 0.019, 0.0155, SUIT],
    [6, 0.0155, 0.011, SUIT]
  ])
    tube(
      [
        [-0.1, 0.0004],
        [-0.06, r0 * 0.8],
        [0, r0],
        [1, r1],
        [1.06, r1 * 0.8],
        [1.1, 0.0004]
      ],
      10,
      { bone, colour, gloss: 0.15 }
    );

  // The paddle, and the hands on it.
  const along = f => [-1, 1].forEach(f);
  skin(
    [-0.3, 0.3].map(z => ring(8, a => [0.0058 * Math.cos(a), 0.0058 * Math.sin(a), z])),
    { bone: 7, colour: BLACK, gloss: 0.6 }
  );
  along(side => {
    ball([0, 0, side * GRIP], [0.014, 0.014, 0.017], { bone: 7, colour: SKIN });
    ball([0, 0, side * 0.335], [0.03, 0.0055, 0.072], { bone: 7, colour: WHITE, gloss: 0.8 });
  });

  return { vertices: new Float32Array(out.flat()), indices: new Uint16Array(indices) };
}

/* ---------- Moving it ---------- */
// 4 × 4 matrices, column by column. A frame: three axes and an origin.
const frame = (x, y, z, o) => [...x, 0, ...y, 0, ...z, 0, ...o, 1];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scale = (a, k) => a.map(v => v * k);
const add = (a, b) => a.map((v, i) => v + b[i]);
const unit = a => scale(a, 1 / Math.hypot(...a));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// From joint a to joint b: the bone's y runs from one to the other, and it is not stretched across.
const limb = (a, b) => {
  const d = b.map((v, i) => v - a[i]);
  const len = Math.hypot(...d);
  const y = scale(d, 1 / len);
  const x = unit(cross(y, Math.abs(y[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
  return frame(x, d, cross(x, y), a);
};

// Where every bone is at this point of the stroke (phase, radians: right blade in at 0, left at π), and how far over a
// waterfall it is (drop 0..1): on the way down the paddler leans back and holds the paddle up, level.
export function pose(phase, drop) {
  const calm = 1 - drop;
  const roll = 0.72 * Math.cos(phase) * calm; // the blade on the right goes down first
  const turn = -0.5 * Math.sin(phase) * calm; // and is pulled back as the shoulders turn
  const [cr, sr, ct, st] = [Math.cos(roll), Math.sin(roll), Math.cos(turn), Math.sin(turn)];
  const hub = mix([0.125, 0.168, 0], [0.1, 0.262, 0], drop);
  // The shaft: tilted about x, then turned about y.
  const z = [cr * st, -sr, cr * ct];
  const x = [ct, 0, -st];
  const paddle = frame(x, cross(z, x), z, hub);

  const lean = 0.12 - 0.3 * drop;
  const twist = 0.55 * turn;
  const [cl, sl, cw, sw] = [Math.cos(lean), Math.sin(lean), Math.cos(twist), Math.sin(twist)];
  const waist = [0, 0.1, 0];
  const up = [sl, cl, 0];
  const right = [sw * cl, -sw * sl, cw];
  const about = (r, o) => frame(cross(up, r), up, r, add(o, scale(up, -o[1])));
  const torso = about(right, waist);
  // The head looks where the kayak is going.
  const head = about(unit([0.3 * right[0], 0.3 * right[1], right[2]]), waist);

  const arm = side => {
    const from = add(add(waist, scale(up, 0.105)), scale(right, side * SHOULDER));
    const to = add(hub, scale(z, side * GRIP));
    const d = to.map((v, i) => v - from[i]);
    const len = Math.hypot(...d);
    // The elbow hangs down and out from the line between them.
    const line = scale(d, 1 / len);
    const hang = [-0.2, -0.75, side * 0.65];
    const off = unit(add(hang, scale(line, -(hang[0] * line[0] + hang[1] * line[1] + hang[2] * line[2]))));
    const elbow = add(add(from, scale(d, 0.5)), scale(off, Math.sqrt(Math.max(ARM ** 2 - (len / 2) ** 2, 1e-6))));
    return [...limb(from, elbow), ...limb(elbow, to)];
  };
  const still = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  return new Float32Array([...still, ...torso, ...head, ...arm(1), ...arm(-1), ...paddle]);
}
