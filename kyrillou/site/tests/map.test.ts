import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { project, buildingHeight, streetFrame, withinRadius } from '../src/scene/map.ts'
import { bakeOverpass, proceduralMap } from '../scripts/bake-map.mjs'

const fixture = JSON.parse(readFileSync(new URL('./fixtures/overpass-small.json', import.meta.url), 'utf8'))

test('project: the pin is the origin, north is -z, east is +x', () => {
  assert.deepEqual(project(34.774459, 32.418925), [0, 0])
  const [, z] = project(34.775459, 32.418925)
  assert.ok(Math.abs(z + 110.5) <= 1, `z ${z}`)
  assert.ok(project(34.774459, 32.419925)[0] > 85)
})

test('buildingHeight: levels x 3.2, else height, else 6.4', () => {
  assert.ok(Math.abs(buildingHeight({ 'building:levels': '3' }) - 9.6) < 1e-9)
  assert.equal(buildingHeight({ height: '12.5' }), 12.5)
  assert.equal(buildingHeight({ height: '12.5 m' }), 12.5)
  assert.equal(buildingHeight({}), 6.4)
  assert.equal(buildingHeight(undefined), 6.4)
  assert.equal(buildingHeight({ 'building:levels': 'many' }), 6.4)
})

test('bake: the Overpass fixture yields closed building polygons and named roads', () => {
  const m = bakeOverpass(fixture)
  assert.equal(m.source, 'osm')
  assert.equal(m.buildings.length, 3) // the open way is dropped
  for (const b of m.buildings) {
    assert.ok(b.poly.length >= 4)
    assert.deepEqual(b.poly[0], b.poly[b.poly.length - 1])
  }
  assert.deepEqual(m.buildings.map((b) => b.h), [9.6, 6.4, 12.5])
  assert.equal(m.roads.length, 2) // the footway is dropped
  assert.ok(m.roads.some((r) => r.name === 'Nikodimou Mylona'))
})

test('streetFrame: nearest point on Nikodimou Mylona, facing from the shop to the street', () => {
  const f = streetFrame(bakeOverpass(fixture).roads)
  assert.ok(Math.abs(f.dist - 9) < 0.5)
  assert.ok(Math.abs(Math.abs(f.t[0]) - 1) < 0.05)
  assert.ok(f.f[1] > 0.9) // the street is south of the shop
})

test('procedural fallback: same shape, deterministic, small, street through the pin', () => {
  const a = proceduralMap()
  assert.equal(a.source, 'procedural')
  assert.ok(a.buildings.length > 500)
  assert.deepEqual(JSON.stringify(proceduralMap()), JSON.stringify(a))
  assert.ok(JSON.stringify(a).length < 300_000)
  assert.ok(a.roads.some((r) => r.name === 'Nikodimou Mylona'))
  for (const b of a.buildings) assert.deepEqual(b.poly[0], b.poly[b.poly.length - 1])
  assert.ok(withinRadius(a, 300).buildings.length < a.buildings.length)
})
