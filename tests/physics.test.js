import test from 'node:test'
import assert from 'node:assert/strict'
import { Lane, initPhysics, DT, LEVELS } from '../src/physics.js'

await initPhysics()

function advance(lane,x,z,time) {
  for(let i=0; i<Math.round(time/DT) && !lane.finished; i++) lane.step({x,z})
}
function shot(x,z,level) {
  const lane = new Lane(level)
  advance(lane,x,z,18)
  assert.ok(lane.finished)
  return lane
}

test('Medium is the default and harder levels scale the physical pieces and lane', () => {
  assert.equal(new Lane().level, 'medium')
  const close = (a,b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} should equal ${b}`)
  for (const [level, scale, length, bounce] of [
    ['easy', 1, 1, .47], ['medium', .9, 1.15, .32], ['hard', .8, 1.3, .18]
  ]) {
    const lane = new Lane(level)
    close(lane.end * 2, 5.5 * length)
    close(lane.ball.translation().z, lane.end - .43)
    close(lane.ballShape.radius(), .171 * scale)
    const head = lane.pins[0].body
    close(head.translation().z, 1.335 - lane.end)
    close(head.collider(1).radius(), .111 * scale)
    close(head.collider(1).restitution(), bounce)
    close(lane.pins[9].body.translation().x, .5505)
    lane.world.free()
  }
})
test('the same pocket shot takes longer to reach the pins but can strike at every level', () => {
  let previous = 0
  for (const level of ['easy', 'medium', 'hard']) {
    const lane = new Lane(level)
    const tilt = {x:.02253, z:-.3}
    for (let i=0; !lane.impact && i<5/DT; i++) lane.step(tilt)
    assert.ok(lane.impact && lane.elapsed > previous)
    previous = lane.elapsed
    advance(lane,tilt.x,tilt.z,5)
    assert.ok(lane.finished)
    assert.deepEqual(lane.standing(), [])
    lane.world.free()
  }
})

test('the ball waits at rest and builds speed under a constant tilt', () => {
  const slow = new Lane(), fast = new Lane()
  advance(slow,0,0,5)
  assert.equal(slow.started,false)
  assert.ok(Math.abs(slow.ball.translation().z - slow.start) < 1e-6)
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
  const strong = shot(.024,-.33,'easy'), soft = shot(0,-.05,'easy')
  assert.ok(strong.hits.size === 10)
  assert.equal(strong.standing().length,0)
  assert.ok(soft.standing().length > 4)
  const ids = soft.standing()
  soft.rack(ids)
  assert.deepEqual(soft.standing(), ids)
  assert.equal(soft.started,false)
})
test('both gutters capture the ball at every level, even against a reversal of tilt', () => {
  for (const level of Object.keys(LEVELS)) {
    for (const side of [-1,1]) {
      const lane = new Lane(level)
      advance(lane, .32*side,-.18,1)
      assert.equal(lane.gutter,side)
      advance(lane,-.42*side,.16,8)
      assert.ok(lane.finished)
      assert.equal(lane.standing().length,10)
      lane.world.free()
    }
  }
})
