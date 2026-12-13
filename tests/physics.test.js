import test from 'node:test'
import assert from 'node:assert/strict'
import { Lane, initPhysics, DT, END, START } from '../src/physics.js'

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

test('the lane and pieces keep the original Hard dimensions and pin bounce', () => {
  const lane = new Lane()
  const close = (a,b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} should equal ${b}`)
  close(END * 2, 7.15)
  close(lane.ball.translation().z, END - .43)
  close(lane.ballShape.radius(), .1368)
  const head = lane.pins[0].body
  close(head.translation().z, 1.335 - END)
  close(head.collider(1).radius(), .0888)
  close(head.collider(1).restitution(), .18)
  close(lane.pins[9].body.translation().x, .5505)
  lane.free()
})
test('the ball crosses the long lane before reaching the pins', () => {
  const lane = new Lane()
  advance(lane,0,-.3,2.2)
  assert.equal(lane.impact,false)
  assert.deepEqual(lane.contacts,[])
  advance(lane,0,-.3,.2)
  assert.equal(lane.impact,true)
  lane.free()
})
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
  slow.free()
  fast.free()
})
test('a pocket shot topples pins through impacts and leaves fewer than a soft roll', () => {
  const strong = shot(.02253,-.3), soft = shot(0,-.05)
  assert.ok(strong.hits.size === 10)
  assert.equal(strong.standing().length,0)
  assert.ok(soft.standing().length > 4)
  const ids = soft.standing()
  soft.rack(ids)
  assert.deepEqual(soft.standing(), ids)
  assert.equal(soft.started,false)
  assert.deepEqual(soft.contacts,[])
  strong.free()
  soft.free()
})
test('contact sounds follow the force and timing of the hit and subsequent pin falls', () => {
  const strong = shot(.02253,-.3), soft = shot(0,-.05)
  const contacts = strong.contacts
  assert.equal(contacts[0].kind,'ball')
  assert.ok(contacts[0].impulse > soft.contacts[0].impulse)
  assert.ok(contacts.some(c => c.kind === 'pin'))
  assert.ok(contacts.some(c => c.kind === 'deck'))
  assert.ok(contacts.at(-1).time - contacts[0].time > .4)
  for (const [i,c] of contacts.entries()) {
    assert.ok(c.impulse > 0 && Number.isFinite(c.x))
    if (i) assert.ok(c.time >= contacts[i-1].time)
  }
  strong.free()
  soft.free()
})
test('both gutters capture the ball, even against a reversal of tilt', () => {
  for (const side of [-1,1]) {
    const lane = new Lane()
    advance(lane, .32*side,-.18,1)
    assert.equal(lane.gutter,side)
    advance(lane,-.42*side,.16,8)
    assert.ok(lane.finished)
    assert.equal(lane.standing().length,10)
    assert.deepEqual(lane.contacts,[])
    lane.free()
  }
})
