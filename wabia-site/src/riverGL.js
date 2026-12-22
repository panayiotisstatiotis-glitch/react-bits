import { FLOATS as BOAT_FLOATS, kayak, pose } from './kayak.js';

// Draws the river and the kayak on it (WebGL 2): sections from river.js become a mesh, and the shaders make it water.
// The view looks down 35° (river.js SIN). World axes: x right, y up, z toward the viewer.

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

/* ---------- Two tiling textures, painted once at the start ---------- */
// waves: ripple slope across and along the flow, ripple height, foam lace.
// stone: rock slope across and down, rock height, long streaks for the falls.
const PAINT = `${HEAD}
in vec2 uv;
uniform int uWhich;
out vec4 o;
float hash(ivec2 p) {
  uint n = uint(p.x) * 1597334673u ^ uint(p.y) * 3812015801u;
  n = (n ^ (n >> 15)) * 2246822519u;
  n ^= n >> 13;
  return float(n & 0xffffffu) / 16777215.;
}
ivec2 wrap(ivec2 p, ivec2 n) { return ((p % n) + n) % n; }
// Gradient noise that repeats every n cells: about -0.7 to 0.7.
float noise(vec2 p, ivec2 n) {
  vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.);
  float v[4];
  for (int k = 0; k < 4; k++) {
    vec2 c = vec2(k & 1, k >> 1);
    float a = 6.2832 * hash(wrap(ivec2(i + c), n));
    v[k] = dot(vec2(cos(a), sin(a)), f - c);
  }
  return mix(mix(v[0], v[1], u.x), mix(v[2], v[3], u.x), u.y);
}
// Distance to the nearest and the second nearest of the points scattered one to a cell.
vec2 cells(vec2 p, ivec2 n) {
  vec2 i = floor(p), f = p - i, d = vec2(9.);
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      ivec2 c = wrap(ivec2(i) + ivec2(x, y), n);
      vec2 q = vec2(x, y) + vec2(hash(c), hash(c + 71)) - f;
      float l = dot(q, q);
      d = l < d.x ? vec2(l, d.x) : l < d.y ? vec2(d.x, l) : d;
    }
  return sqrt(d);
}
vec2 warp(vec2 p, float k) {
  return p + k * vec2(noise(p * 4., ivec2(4)), noise(p * 4. + 1.5, ivec2(4)));
}
float ripples(vec2 p) {
  vec2 q = warp(p, .06);
  float h = .55 * noise(q * 5., ivec2(5)) + .3 * noise(q * 9. + .3, ivec2(9));
  // Sharp crests, round troughs, finer and finer.
  float a = .3;
  for (int i = 0; i < 4; i++) {
    int n = 13 << i;
    float r = 1. - 2. * abs(noise(q * float(n), ivec2(n)));
    h += a * (r * r - .4);
    a *= .34;
  }
  return h;
}
float stone(vec2 p) {
  vec2 q = warp(p, .05);
  float h = .8 - .75 * cells(q * 6., ivec2(6)).x;
  float a = .34;
  for (int i = 0; i < 5; i++) {
    int n = 7 << i;
    h += a * (1. - 2.6 * abs(noise(q * float(n), ivec2(n))) - .3);
    a *= .5;
  }
  return h;
}
float lace(vec2 p) {
  vec2 q = warp(p, .09);
  vec2 a = cells(q * 7., ivec2(7)), b = cells(q * 17., ivec2(17)), c = cells(q * 37., ivec2(37));
  float web = max(1. - smoothstep(0., .2, a.y - a.x), .8 * (1. - smoothstep(0., .26, b.y - b.x)));
  web = max(web, .5 * (1. - smoothstep(0., .4, c.y - c.x)));
  return clamp(web * (.62 + .8 * noise(q * 5., ivec2(5))) + .22 * noise(q * 60., ivec2(60)), 0., 1.);
}
float streaks(vec2 p) {
  float w = .035 * noise(p * vec2(6., 3.), ivec2(6, 3));
  float s = .5 * noise(vec2((p.x + w) * 14., p.y * 2.), ivec2(14, 2)) + .4 * noise(vec2((p.x + w) * 34., p.y * 3.), ivec2(34, 3)) + .3 * noise(vec2(p.x * 80., p.y * 5.), ivec2(80, 5));
  return clamp(.5 + 1.15 * s, 0., 1.);
}
void main() {
  vec2 e = vec2(1. / 512., 0.);
  if (uWhich == 0) {
    float h = ripples(uv);
    vec2 g = vec2(ripples(uv + e.xy) - h, ripples(uv + e.yx) - h) * 512. / 24.;
    o = vec4(.5 + .5 * clamp(g, -1., 1.), clamp(.5 + .5 * h, 0., 1.), lace(uv));
  } else {
    float h = stone(uv);
    vec2 g = vec2(stone(uv + e.xy) - h, stone(uv + e.yx) - h) * 512. / 24.;
    o = vec4(.5 + .5 * clamp(g, -1., 1.), clamp(.15 + .7 * h, 0., 1.), streaks(uv));
  }
}`;

const FULL = `${HEAD}
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv * 2. - 1., 0., 1.);
}`;

/* ---------- The water and its banks ---------- */
const WATER_VS = `${HEAD}
layout(location = 0) in vec4 aA; // x, y; across (-1..1 is water); across in px, seen from above
layout(location = 1) in vec4 aB; // tau, half-width, px past the lip, px past the base
layout(location = 2) in vec3 aC; // flow on the screen, calm (0..1: text lies over it)
uniform vec2 uView, uShift; // the canvas, px; from the strip's own coordinates to the screen
out vec2 vAt, vGround, vFlow, vDrop;
out float vT, vA, vTau, vH, vCalm;
void main() {
  vGround = aA.xy;
  vAt = aA.xy + uShift;
  vT = aA.z;
  vA = aA.w;
  vTau = aB.x;
  vH = aB.y;
  vDrop = aB.zw;
  vFlow = aC.xy;
  vCalm = aC.z;
  vec2 p = vAt / uView * 2. - 1.;
  gl_Position = vec4(p.x, -p.y, 0., 1.);
}`;

const LIGHTS = `
const float S = .574, C = .819;
const vec3 V = vec3(0., S, C);
const vec3 KEY = vec3(-.371, .636, .677);   // from above, in front, on the left
const vec3 MOON = vec3(-.253, .455, -.854); // low, behind: glitters on level water
`;

const WATER_FS = `${HEAD}
in vec2 vAt, vGround, vFlow, vDrop;
in float vT, vA, vTau, vH, vCalm;
uniform sampler2D uWaves, uStone;
uniform float uTime, uBank, uPool, uFront; // bank width, foam below a fall, how far the river has poured: px
uniform bvec3 uHas; // what this stretch of river has: level water, falling water, a pool under a fall
uniform vec4 uPanel[3]; // light, dark, light: their edges on the screen (left, top, right, bottom)
uniform vec2 uPanelLook[3]; // how much each shows, corner radius
uniform vec4 uBoat; // where the kayak is on the screen, how long it is (0: none), how fast it moves through the water
uniform vec3 uBow, uSide; // the way it points, and its right-hand side
uniform float uSplash; // seconds since it came down a fall
uniform vec3 uRing[6]; // rings spreading from a touch: where on the screen, seconds since
uniform int uRings;
out vec4 o;
${LIGHTS}
// A distance on the screen, laid on the water: flat on the runs, upright on the falls.
vec3 over(vec2 d, float fall) { return vec3(d.x, -fall * d.y / C, (1. - fall) * d.y / S); }
float inside(vec2 p, vec4 r, float round) {
  vec2 q = abs(p - .5 * (r.xy + r.zw)) - .5 * (r.zw - r.xy) + round;
  return clamp(.5 - length(max(q, 0.)) - min(max(q.x, q.y), 0.) + round, 0., 1.);
}
vec3 sky(vec3 r, float lit) {
  float glow = exp(-pow((r.y - .2) / .24, 2.)) * smoothstep(.5, -.7, r.z);
  vec3 night = mix(vec3(.012, .045, .16), vec3(.002, .008, .035), smoothstep(.1, .9, r.y)) + vec3(.05, .4, 1.) * glow;
  vec3 day = mix(vec3(.5, .78, 1.), vec3(.1, .4, .9), smoothstep(.1, .9, r.y)) + vec3(.5) * glow;
  return mix(night, day, lit);
}
void main() {
  float lit = max(uPanelLook[0].x * inside(vAt, uPanel[0], uPanelLook[0].y) * (1. - uPanelLook[1].x * inside(vAt, uPanel[1], uPanelLook[1].y)),
    uPanelLook[2].x * inside(vAt, uPanel[2], uPanelLook[2].y));

  vec4 rock = texture(uStone, vGround / 300.);
  float grain = rock.b - .5;
  // Past the waterline, px: the banks wander with the rock they are made of.
  float e = (abs(vT) - 1.) * vH + grain * min(.42 * vH, 46.);
  // The edge and the pool are never ruler-straight.
  float lip = vDrop.x + grain * 26.;
  float base = vDrop.y + grain * 34.;
  float fall = smoothstep(-16., 12., lip) * (1. - smoothstep(-26., 6., base));

  float now = vTau - uTime;
  vec2 p = vec2(vA, now * 110.);
  vec4 w1 = texture(uWaves, p / vec2(470., 640.));
  vec4 w2 = texture(uWaves, vec2(vA, (vTau - uTime * 1.18) * 110.) / vec2(190., 290.) + .37);
  float mixing = texture(uWaves, p / vec2(1100., 1900.) + .61).b;
  vec2 slope = (w1.rg - .5) * 1.25 + (w2.rg - .5) * .6;
  // How quiet it must be here, for text. The current frays the edges of the quiet patches.
  float calm = clamp(vCalm + (w1.b - .5) * 5. * vCalm * (1. - vCalm), 0., 1.);

  // The surface: level on the runs, upright on the falls.
  vec3 T = normalize(mix(vec3(vFlow.x, 0., vFlow.y / S), vec3(0., -1., 0.), fall));
  float a = fall * 1.5;
  vec3 N0 = vec3(0., cos(a), sin(a));
  vec3 B = normalize(cross(N0, T));
  T = cross(B, N0);
  for (int i = 0; i < uRings; i++) {
    vec3 d = over(vAt - uRing[i].xy, fall);
    float r = length(d), age = uRing[i].z, off = r - 10. - 120. * age;
    slope += 2.6 * sin(off * .3) * exp(-pow(off / (9. + 30. * age), 2.) - 2.6 * age) * vec2(dot(d, B), dot(d, T)) / max(r, 1.);
  }
  vec3 N = normalize(N0 - .4 * (slope.x * B + slope.y * T));

  vec3 abyss = mix(vec3(.001, .004, .022), vec3(.035, .2, .62), lit);
  vec3 deep = mix(vec3(.002, .013, .085), vec3(.045, .26, .74), lit);
  vec3 royal = mix(vec3(.002, .055, .37), vec3(.055, .33, .88), lit);
  vec3 neon = mix(vec3(.002, .21, .9), vec3(.09, .46, 1.), lit);
  vec3 pale = mix(vec3(.035, .4, 1.), vec3(.34, .7, 1.), lit);
  vec3 ice = mix(vec3(.5, .82, 1.), vec3(1.), lit);

  float depth = 1. - vT * vT;
  float NV = max(dot(N, V), 0.);
  vec3 run = vec3(0.), veil = vec3(0.);
  float s = .3;
  // Level water: what is under it, what it mirrors, and the odd glint.
  if (uHas.x) {
    float lines = texture(uStone, vec2(vA / 760. + (w1.r - .5) * .06, now * 110. / 2600.)).a;
    vec3 water = mix(deep, royal, smoothstep(.34, .7, mixing + .35 * (lines - .5)));
    water = mix(water, abyss, .6 * smoothstep(.3, 1., depth) * (1. - mixing));
    water = mix(water, neon, .42 * smoothstep(.52, .8, w1.b) + .16 * (1. - depth));
    float mirror = .13 + .87 * pow(1. - NV, 3.);
    run = water * (.4 + .8 * max(dot(N, KEY), 0.)) + mirror * sky(reflect(-V, N), lit);
    float glint = pow(max(dot(N, normalize(MOON + V)), 0.), 300.) * smoothstep(.42, .7, mixing);
    run += ice * glint * mix(1.7, 1., lit) * (1. - calm);
  }
  // Falling water: a glassy sheet over the edge that tears into streaks and lumps, whiter the further it falls.
  if (uHas.y) {
    float down = clamp(lip / max(lip - base, 1.), 0., 1.);
    float across = vA + (w1.r - .5) * 26. * down;
    float wide = textureLod(uWaves, vec2(across / 1300. + .2, .31), 5.).b;
    float bend = textureLod(uWaves, vec2((across + 24.) / 1300. + .2, .31), 5.).b - wide;
    float s1 = texture(uStone, vec2(across / 620., now * 110. / 1050.)).a;
    float s2 = texture(uStone, vec2(across / 240. + .4, (vTau - uTime * 1.22) * 110. / 720.)).a;
    float lump = texture(uWaves, vec2(across / 300., now * 110. / 640.)).b * .6 + texture(uWaves, vec2(across / 140. + .5, (vTau - uTime * 1.1) * 110. / 420.)).b * .4;
    s = .5 * s1 + .34 * s2 + 1.1 * (wide - .5) + .9 * (lump - .5) + .08;
    float thick = smoothstep(.12, .78, s + .12 * down);
    float white = smoothstep(.6, 1.04, s + .2 * down * down) * (1. - calm);
    veil = mix(mix(abyss, deep, .6), mix(royal, neon, .4), thick);
    veil = mix(veil, neon, .55 * smoothstep(.5, .85, s1 * .6 + lump * .5));
    veil = mix(veil, pale, .8 * smoothstep(.4, .86, s + .1 * down) * (1. - .85 * calm));
    veil = mix(veil, ice, .92 * white);
    float sun = max(dot(normalize(vec3(-bend * 16. - (s2 - .5) * .7, .3, 1.)), KEY), 0.);
    veil *= mix(vec3(.2, .3, .5), vec3(1.15), smoothstep(.1, .95, sun));
    // Over the edge the water bends the light.
    veil += (.1 + .9 * w1.b * w2.b) * mix(neon, ice, .3) * exp(-pow((lip - 5.) / 7., 2.));
  }
  vec3 col = mix(run, veil, smoothstep(.2, .75, fall));

  // Foam: along the banks, and where a fall lands and streams away.
  float web = .62 * texture(uWaves, p / vec2(270., 400.) + .13).a + .5 * texture(uWaves, p / vec2(120., 190.) + .71).a;
  float shore = smoothstep(-min(.34 * vH, 34.), 3., e);
  float boil = .5, pool = 0.;
  if (uHas.z) {
    boil = texture(uWaves, vec2(vA / 210., base / 150. - uTime * .22) + .3).b;
    pool = smoothstep(-36., 4., base + (boil - .5) * 60.) * (1. - smoothstep(.05 * uPool, uPool, base + (boil - .5) * .5 * uPool));
  }
  float much = max(.55 * shore * (1. - .4 * fall), pool) * (1. - .9 * calm);
  // Around the kayak: its shadow, foam along the hull, a wake behind, a ring where it lands.
  vec3 d = over(vAt - uBoat.xy, fall) / max(uBoat.z, 1.);
  float shadow = 0.;
  if (uBoat.z > 0. && dot(d, d) < 5.) {
    float u = dot(d, uBow), v = abs(dot(d, uSide)), behind = max(-u - .3, 0.);
    // They stay on the water it is on: not down the fall ahead of it, nor up the one it came down.
    float same = 1. - abs(fall - smoothstep(.15, .85, -uBow.y));
    float hull = length(vec2(u / .5, v / .1));
    shadow = (1. - smoothstep(.8, 1.8, hull)) * same;
    float arms = exp(-pow((v - .07 - .3 * behind) / (.03 + .06 * behind), 2.)) + .7 * exp(-pow(v / (.07 + .1 * behind), 2.));
    float wake = step(.001, behind) * arms * exp(-1.5 * behind) * uBoat.w * same * smoothstep(5., 2.5, dot(d, d));
    float ring = exp(-pow((length(d) - .2 - 1.3 * uSplash) / (.1 + .12 * uSplash), 2.)) * max(1. - uSplash / .9, 0.);
    much = max(much, max(.85 * smoothstep(1.75, 1.1, hull) * (.45 + .55 * uBoat.w) * same, max(.9 * wake, ring)));
  }
  float foam = smoothstep(1. - .8 * much, 1.3 - .72 * much, web + .3 * much) * (1. - .85 * calm);
  vec3 froth = mix(mix(royal, pale, .5), ice, .35 + .65 * smoothstep(.25, .75, boil * .55 + web * .5));
  col *= 1. - .55 * shadow;
  col = mix(col, froth * (.5 + .7 * max(dot(N, KEY), 0.)), foam * .9);

  // The far bank stands over the water and darkens it.
  float side = sign(vT) * vFlow.x * (1. - fall);
  col *= 1. - .6 * max(side, 0.) * smoothstep(-44., 0., e) * (1. - lit * .5);

  // Quiet water under text.
  col = mix(col, mix(deep * .6, pale, lit), .84 * calm);

  // The banks: wet rock, lit from above; on the far side its face shows, on the near side only its rim.
  float wall = 20. * max(side, 0.);
  float upright = max(smoothstep(wall + 3., wall - 3., e) * step(.5, wall), fall);
  vec3 R0 = normalize(mix(vec3(0., 1., 0.), vec3(0., .25, 1.), upright));
  vec3 Rn = normalize(R0 + 1.5 * vec3(.5 - rock.r, upright * (rock.g - .5), (.5 - rock.g) * (1. - upright)));
  vec3 granite = mix(vec3(.012, .02, .042), vec3(.46, .52, .6), lit) * (.35 + 1.3 * rock.b);
  vec3 land = granite * (.35 + 1.5 * max(dot(Rn, KEY), 0.));
  float wet = exp(-max(e, 0.) / 9.);
  land *= 1. - .55 * wet;
  land += (wet * .8 + .12) * pow(max(dot(Rn, normalize(KEY + V)), 0.), 40.) * mix(vec3(.25, .5, 1.), vec3(.6), lit) * (1. - .9 * calm);
  land += neon * .05 * exp(-max(e, 0.) / 26.) * (1. - lit);
  float rim = (1. - upright) * smoothstep(0., 2., e) * (1. - smoothstep(2., 6., e));
  land += rim * mix(vec3(.03, .1, .28), vec3(.2), lit) * (1. - .7 * calm);
  float reach = uBank * mix(1., 1.9, fall);
  float ground = 1. - smoothstep(.1 * reach, .8 * reach, e - grain * reach * .7);

  float wetEdge = smoothstep(-1.2, 1.2, e - fall * (s - .3) * 26.);
  col = mix(col, land, wetEdge);
  float alpha = mix(1., ground, wetEdge);

  // Mist hangs where the water lands.
  if (uHas.z) {
    float puff = texture(uWaves, vec2(vA * .6, base * .8 + uTime * 26.) / 420. + .2).b * texture(uWaves, vec2(vA - uTime * 14., base) / 610.).b;
    float mist = exp(-pow((base + 14.) / 74., 2.)) * smoothstep(.12, .42, puff) * (1. - smoothstep(-20., .9 * reach, e));
    // It is gone by the end of the pool, before the river looks ahead to the next fall.
    mist *= .66 * (1. - .9 * calm) * (1. - smoothstep(.4 * uPool, uPool, base));
    col = mix(col, mix(mix(pale, ice, .45) * .6, ice, lit), mist);
    alpha = max(alpha, mist);
  }

  // While the river pours in, its front is a line of foam.
  float front = uFront - vAt.y + grain * 60.;
  alpha *= smoothstep(-6., 6., front);
  col = mix(ice, col, smoothstep(0., 90., front));

  col = 1. - exp(-1.35 * col * mix(1., 1.35, lit));
  o = vec4(pow(col, vec3(1. / 2.2)) * alpha, alpha);
}`;

/* ---------- The kayak ---------- */
const BOAT_VS = `${HEAD}
layout(location = 0) in vec3 aAt;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColour;
layout(location = 3) in vec2 aLook; // its bone, how glossy
uniform mat4 uBone[8];
uniform mat4 uPose; // from the boat to the world, px
uniform vec2 uView, uAt;
out vec3 vNormal, vColour, vOn;
out float vGloss;
${LIGHTS}
void main() {
  mat4 bone = uBone[int(aLook.x + .5)];
  vOn = (bone * vec4(aAt, 1.)).xyz;
  vec3 w = (uPose * vec4(vOn, 1.)).xyz;
  vNormal = mat3(uPose) * mat3(bone) * aNormal;
  vColour = aColour;
  vGloss = aLook.y;
  vec2 p = (uAt + vec2(w.x, w.z * S - w.y * C)) / uView * 2. - 1.;
  gl_Position = vec4(p.x, -p.y, -(w.y * S + w.z * C) / 600., 1.);
}`;

const BOAT_FS = `${HEAD}
in vec3 vNormal, vColour, vOn;
in float vGloss;
uniform float uTime;
out vec4 o;
${LIGHTS}
void main() {
  // What is under water does not show.
  if (vOn.y < .004 * sin(vOn.x * 40. + uTime * 5.)) discard;
  vec3 N = normalize(vNormal);
  float sun = max(dot(N, KEY), 0.);
  float sky = .5 + .5 * N.y;
  vec3 c = vColour * (.3 * sky + .95 * sun + vec3(.02, .07, .13) * (1. - sky));
  c += vGloss * (.7 * pow(max(dot(N, normalize(KEY + V)), 0.), 70.) + vec3(.5, .75, 1.) * .3 * pow(1. - max(dot(N, V), 0.), 4.));
  o = vec4(pow(min(c, 1.), vec3(1. / 2.2)), 1.);
}`;

const program = (gl, vs, fs) => {
  const p = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs]
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  return p;
};
// Uniform locations by name, looked up when first used.
const uniforms = (gl, p) => {
  const found = {};
  return name => (name in found ? found[name] : (found[name] = gl.getUniformLocation(p, name)));
};
const ready = (gl, p) => {
  if (gl.getProgramParameter(p, gl.LINK_STATUS)) return true;
  if (!gl.isContextLost())
    console.error('river:', gl.getProgramInfoLog(p), ...gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)));
  return false;
};

// Across a section: the water, bank to bank, and two steps up each bank (px past the waterline, as shares of the bank).
const WATER = Array.from({ length: 13 }, (_, i) => i / 6 - 1);
const COLS = WATER.length + 4;
const FLOATS = 11;
const ROWS = 512;

// Drawing this without a graphics chip takes half a second a frame, and browsers may offer that even when asked not to.
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

// The renderer for a canvas, or null where there is no WebGL 2 or no graphics chip to run it.
export function createRiver(canvas) {
  const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  if (!gl || SOFTWARE.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) return null;

  // Compiled in the background where the browser can, so the page never waits for it.
  const later = gl.getExtension('KHR_parallel_shader_compile');
  const paint = program(gl, FULL, PAINT);
  const water = program(gl, WATER_VS, WATER_FS);
  const boat = program(gl, BOAT_VS, BOAT_FS);
  const programs = [paint, water, boat];
  const at = uniforms(gl, water);
  const boatAt = uniforms(gl, boat);
  const data = new Float32Array(ROWS * COLS * FLOATS);
  let textures, vao, vbo, hull, corners;
  let works; // undefined until the shaders are in

  const layout = (sizes, floats) =>
    sizes.reduce((offset, size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, floats * 4, offset);
      return offset + size * 4;
    }, 0);

  const setup = () => {
    // The textures.
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    const target = gl.createFramebuffer();
    textures = [0, 1].map(which => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA8, 512, 512);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, 512, 512);
      gl.useProgram(paint);
      gl.uniform1i(gl.getUniformLocation(paint, 'uWhich'), which);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      return t;
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(target);
    gl.deleteProgram(paint);

    // The mesh: a grid of ROWS sections, COLS points each; the vertices are written afresh for each frame.
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    layout([4, 4, 3], FLOATS);
    const quads = new Uint16Array((ROWS - 1) * (COLS - 1) * 6);
    for (let r = 0, q = 0; r < ROWS - 1; r++)
      for (let c = 0; c < COLS - 1; c++) {
        const v = r * COLS + c;
        quads.set([v, v + 1, v + COLS, v + 1, v + COLS + 1, v + COLS], 6 * q++);
      }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, quads, gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    // The kayak's.
    const model = kayak();
    hull = gl.createVertexArray();
    corners = model.indices.length;
    gl.bindVertexArray(hull);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, model.vertices, gl.STATIC_DRAW);
    layout([3, 3, 3, 2], BOAT_FLOATS);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  };

  let view = [1, 1];
  let calls = [];
  return {
    // Whether it can draw yet. Ask once a frame: it gets everything ready when the shaders come in.
    ready() {
      if (
        works === undefined &&
        !(later && programs.some(p => !gl.getProgramParameter(p, later.COMPLETION_STATUS_KHR)))
      ) {
        works = programs.every(p => ready(gl, p));
        if (works) setup();
      }
      return !!works;
    },
    // The canvas in CSS px, and how many of its own px it draws for each.
    size(w, h, scale) {
      view = [w, h];
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
    },
    // The river as it lies now. strips: [{ sections, shift, wide, pool, clip }]: sections from river.js, how far to move
    // them to the screen, the river's free half-width seen from above (its patterns are laid to it), how far the foam
    // below its falls runs on, and the rows of the screen it stays within (from, to). bank: how wide the banks are.
    // calm(x, y): how quiet the water must be there, for text.
    mesh(strips, bank, calm) {
      calls = [];
      let n = 0;
      for (const { sections, shift, wide, pool, clip } of strips) {
        // Only the stretch on or near the screen.
        const seen = s => {
          const x = Math.abs(s.x + shift[0] - view[0] / 2) - Math.abs(s.bx) - view[0] / 2;
          const y = Math.abs(s.y + shift[1] - view[1] / 2) - Math.abs(s.by) - view[1] / 2;
          return Math.max(x, y) < 2 * bank;
        };
        const start = Math.max(sections.findIndex(seen) - 1, 0);
        const end = Math.min(sections.findLastIndex(seen) + 2, sections.length, start + ROWS - n);
        // One draw call for each stretch of rows that hold the same kinds of water: level, falling, a pool.
        const kinds = i => {
          const [a, b] = [sections[i], sections[i + 1]];
          const level = Math.min(a.lip, b.lip) < 34 || Math.max(a.base, b.base) > -48;
          const falling = Math.max(a.lip, b.lip) > -34 && Math.min(a.base, b.base) < 30;
          const pooled = Math.max(a.base, b.base) > -190 && Math.min(a.base, b.base) < 1.3 * pool + 30;
          return level | (falling << 1) | (pooled << 2);
        };
        for (let i = start, from = start; i < end - 1; i++)
          if (i === end - 2 || kinds(i + 1) !== kinds(i)) {
            calls.push({ first: n + from - start, rows: i + 1 - from, has: kinds(i), shift, pool, clip });
            from = i + 1;
          }
        for (let r = start; r < end; r++, n++) {
          const s = sections[r];
          // Banks reach further beside a fall, as cliffs.
          const reach = (bank * (s.lip > 0 && s.base < 0 ? 1.9 : 1)) / s.h;
          for (let c = 0; c < COLS; c++) {
            const past = c < 2 ? c - 2 : c > COLS - 3 ? c - COLS + 3 : 0;
            const t = past ? Math.sign(past) * (1 + (Math.abs(past) === 1 ? 0.35 : 1) * reach) : WATER[c - 2];
            const x = s.x + t * s.bx;
            const y = s.y + t * s.by;
            const i = (n * COLS + c) * FLOATS;
            data[i] = x;
            data[i + 1] = y;
            data[i + 2] = t;
            data[i + 3] = t * wide;
            // Level rows cross a slanted river aslant: half of that is made up here, so ripples keep their shape.
            data[i + 4] = s.tau + (s.by ? 0 : (0.5 * t * s.bx * s.fx) / 110);
            data[i + 5] = s.h;
            data[i + 6] = s.lip;
            data[i + 7] = s.base;
            data[i + 8] = s.fx;
            data[i + 9] = s.fy;
            data[i + 10] = calm(x + shift[0], y + shift[1]);
          }
        }
      }
      if (!n) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * COLS * FLOATS);
    },
    // One picture of it. front: how far down the screen it has poured. panels: the light panel it runs under, the dark
    // one over that, and a second light one: { box, show, round }. rings: [x, y, seconds since] of each touch.
    // kayak: { at, length, bow, up, side, phase, drop, speed, splash }, or null: where it is on the screen, its axes in
    // the world, the paddler's stroke, how far over a fall it is, its speed through the water (0..1) and the seconds
    // since it came down a fall.
    paint({ time, bank, front, panels, rings = [], kayak: k = null }) {
      const scale = canvas.height / view[1];
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!calls.length) return;
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(water);
      gl.bindVertexArray(vao);
      textures.forEach((t, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
      });
      gl.uniform1i(at('uWaves'), 0);
      gl.uniform1i(at('uStone'), 1);
      gl.uniform2f(at('uView'), ...view);
      gl.uniform1f(at('uTime'), time);
      gl.uniform1f(at('uBank'), bank);
      gl.uniform1f(at('uFront'), front);
      gl.uniform4fv(
        at('uPanel'),
        panels.flatMap(p => p.box)
      );
      gl.uniform2fv(
        at('uPanelLook'),
        panels.flatMap(p => [p.show, p.round])
      );
      gl.uniform1i(at('uRings'), Math.min(rings.length, 6));
      if (rings.length) gl.uniform3fv(at('uRing'), rings.slice(-6).flat());
      gl.uniform4f(at('uBoat'), ...(k ? [...k.at, k.length, k.speed] : [0, 0, 0, 0]));
      if (k) {
        gl.uniform3f(at('uBow'), ...k.bow);
        gl.uniform3f(at('uSide'), ...k.side);
        gl.uniform1f(at('uSplash'), k.splash);
      }
      gl.enable(gl.SCISSOR_TEST);
      for (const { first, rows, has, shift, pool, clip } of calls) {
        const [from, to] = clip.map(y => Math.round(Math.min(Math.max(y, 0), view[1]) * scale));
        gl.scissor(0, canvas.height - to, canvas.width, Math.max(to - from, 0));
        gl.uniform2f(at('uShift'), ...shift);
        gl.uniform1f(at('uPool'), pool);
        gl.uniform3i(at('uHas'), has & 1, has & 2, has & 4);
        gl.drawElements(gl.TRIANGLES, rows * (COLS - 1) * 6, gl.UNSIGNED_SHORT, first * (COLS - 1) * 12);
      }
      gl.disable(gl.SCISSOR_TEST);
      if (!k) return;

      gl.useProgram(boat);
      gl.enable(gl.DEPTH_TEST);
      gl.bindVertexArray(hull);
      const l = k.length;
      const column = (v, m, w) => [v[0] * m, v[1] * m, v[2] * m, w];
      const place = [...column(k.bow, l, 0), ...column(k.up, l, 0), ...column(k.side, l, 0), 0, 0, 0, 1];
      gl.uniformMatrix4fv(boatAt('uPose'), false, place);
      gl.uniformMatrix4fv(boatAt('uBone'), false, pose(k.phase, k.drop));
      gl.uniform2f(boatAt('uView'), ...view);
      gl.uniform2f(boatAt('uAt'), ...k.at);
      gl.uniform1f(boatAt('uTime'), time);
      gl.drawElements(gl.TRIANGLES, corners, gl.UNSIGNED_SHORT, 0);
    }
  };
}
