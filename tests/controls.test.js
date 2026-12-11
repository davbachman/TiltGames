import test from 'node:test'
import assert from 'node:assert/strict'
import {gravity, LevelGate} from '../src/controls.js'
test('tilting the far edge down accelerates up the lane in each orientation', () => {
  for (const coords of [[-15,0,0],[0,15,90],[15,0,180],[0,-15,270]]) {
    const {x,z} = gravity(...coords)
    assert.ok(Math.abs(x)<1e-6)
    assert.ok(z < -0.25)
  }
  assert.ok(gravity(0,15).x > 0.2)
})
test('level for three consecutive seconds unlocks the ball', () => {
  const gate = new LevelGate()
  const flat = gravity(0,0)
  assert.equal(gate.update(.1,gravity(180,0)), 'level')
  assert.equal(gate.update(.5,flat),'3')
  assert.equal(gate.update(1,flat),'2')
  assert.equal(gate.update(.5,gravity(15,0)),'level')
  assert.equal(gate.update(.8,flat),'3')
  assert.equal(gate.update(1,flat),'2')
  assert.equal(gate.update(1,flat),'1')
  assert.equal(gate.update(.21,flat),'ready')
  assert.equal(gate.update(1,gravity(-20,5)),'ready')
})
