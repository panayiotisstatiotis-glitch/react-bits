import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOATS, kayak, pose } from './kayak.js';

const mesh = kayak();
const vertex = i => [...mesh.vertices.subarray(i * FLOATS, (i + 1) * FLOATS)];
const count = mesh.vertices.length / FLOATS;
const apply = (m, [x, y, z]) => [0, 1, 2].map(r => m[r] * x + m[r + 4] * y + m[r + 8] * z + m[r + 12]);
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('the model is sound: real triangles, unit normals, one length long and lying in the water', () => {
  assert.ok(count > 500 && count < 5000, `${count} points`);
  assert.equal(mesh.indices.length % 3, 0);
  assert.ok(mesh.indices.every(i => i < count));
  let [x0, x1] = [9, -9];
  for (let i = 0; i < count; i++) {
    const v = vertex(i);
    assert.ok(v.every(Number.isFinite), `point ${i}`);
    assert.ok(Math.abs(Math.hypot(v[3], v[4], v[5]) - 1) < 1e-3, `normal ${i}`);
    if (v[9] === 0) {
      x0 = Math.min(x0, v[0]);
      x1 = Math.max(x1, v[0]);
    }
  }
  assert.ok(Math.abs(x1 - x0 - 1) < 0.02, `hull ${x0}..${x1}`);
});

test('its surfaces face outward, so the light falls on the right side', () => {
  // The hull, clear of the cockpit (whose rim has an inside too): every normal points away from the line down its middle.
  let wrong = 0;
  let hull = 0;
  for (let i = 0; i < count; i++) {
    const v = vertex(i);
    if (v[9] !== 0 || Math.abs(v[0]) < 0.17 || Math.abs(v[0]) > 0.4 || Math.abs(v[2]) < 0.02) continue;
    hull++;
    if (v[5] * v[2] < -1e-6) wrong++;
  }
  assert.ok(hull > 100 && wrong === 0, `${wrong} of ${hull} face inward`);
});

test('the paddler paddles: each blade goes in at the front on its own side and is pulled back', () => {
  for (const [side, phase] of [
    [1, 0],
    [-1, Math.PI]
  ]) {
    const blade = p => apply(pose(p, 0).subarray(7 * 16), [0, 0, side * 0.33]);
    const [x, y, z] = blade(phase);
    assert.ok(z * side > 0.2, 'on its own side');
    assert.ok(y < 0.05, `in the water: ${y}`);
    assert.ok(blade(phase + 0.2)[0] < x - 0.005, 'pulled back');
    assert.ok(blade(phase + Math.PI)[1] > 0.2, 'out of the water on the other stroke');
  }
});

test('its arms always reach from the shoulders to the paddle, whatever it is doing', () => {
  for (const drop of [0, 0.5, 1])
    for (let i = 0; i < 24; i++) {
      const m = pose((i / 24) * 2 * Math.PI, drop);
      const bone = k => m.subarray(k * 16, k * 16 + 16);
      for (const [side, upper] of [
        [1, 3],
        [-1, 5]
      ]) {
        const elbow = apply(bone(upper), [0, 1, 0]);
        assert.ok(dist(elbow, apply(bone(upper + 1), [0, 0, 0])) < 1e-6, 'the elbow holds');
        const hand = apply(bone(upper + 1), [0, 1, 0]);
        assert.ok(dist(hand, apply(bone(7), [0, 0, side * 0.15])) < 0.012, `hand on the paddle at ${i}, ${drop}`);
        assert.ok(dist(apply(bone(upper), [0, 0, 0]), hand) < 0.27, 'an arm is not made of rubber');
      }
    }
});
