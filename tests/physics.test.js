import test from 'node:test'
import assert from 'node:assert/strict'
import { Lane, initPhysics, DT, START } from '../src/physics.js'

await initPhysics()

function advance(lane,x,z,time) {
  for(let i=0; i<Math.round(time/DT) && !lane.finished; i++) lane.step({x,z})
}
function shot(x,z) {
  const lane = new Lane()
  advance(lane,x,z,18)
  assert.ok(lane.finished)
  return lane
}

test('the ball waits at rest and builds speed under a constant tilt', () => {
  const slow = new Lane(), fast = new Lane()
  advance(slow,0,0,5)
  assert.equal(slow.started,false)
  assert.ok(Math.abs(slow.ball.translation().z - START) < 1e-6)
  advance(slow,0,-.18,.5)
  const v = slow.speed
  advance(slow,0,-.18,.5)
  advance(fast,0,-.3,1)
  assert.ok(v>0 && slow.speed>v && fast.speed>slow.speed)
  advance(fast,.1,-.3,.4)
  assert.ok(fast.ball.translation().x > .035)
  assert.ok(fast.ball.linvel().z < -2)
})
test('a pocket shot topples pins through impacts and leaves fewer than a soft roll', () => {
  const strong = shot(.024,-.33), soft = shot(0,-.05)
  assert.ok(strong.hits.size === 10)
  assert.equal(strong.standing().length,0)
  assert.ok(soft.standing().length > 4)
  const ids = soft.standing()
  soft.rack(ids)
  assert.deepEqual(soft.standing(), ids)
  assert.equal(soft.started,false)
})
test('both gutters capture the ball, even against a reversal of tilt', () => {
  for(const side of [-1,1]) {
    const lane = new Lane()
    advance(lane, .32*side,-.18,1)
    assert.equal(lane.gutter,side)
    advance(lane,-.42*side,.16,6)
    assert.ok(lane.finished)
    assert.equal(lane.standing().length,10)
  }
})
