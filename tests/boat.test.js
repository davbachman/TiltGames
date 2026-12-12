import test from 'node:test'
import assert from 'node:assert/strict'
import {Regatta, STEP, FULL_TILT, MAX_SPEED, BONUS, gates, crossedGate, islands, rocks, piers} from '../src/regatta.js'

function steer(run,x,z,seconds) {
  for (let i=0; i<Math.round(seconds/STEP); i++) run.step(STEP,{x,z})
}

test('neutral waits for a deliberate tilt, more tilt goes faster, leveling coasts to a stop', () => {
  const run = new Regatta()
  steer(run,.01,-.01,4)
  assert.equal(run.elapsed,0)
  steer(run,0,-.12,.6)
  assert.ok(run.speed > 0 && run.speed < MAX_SPEED/2)
  const fast = new Regatta()
  steer(fast,0,-FULL_TILT,.6)
  assert.ok(fast.speed > run.speed && fast.z < run.z)
  const {z,speed} = fast
  steer(fast,0,0,.5)
  assert.ok(fast.z < z && fast.speed < speed && fast.speed > 0)
  steer(fast,0,0,5)
  assert.equal(fast.speed,0)
  assert.ok(fast.elapsed > 6)
})

test('the bow can turn in every direction, using the short turn across south', () => {
  for (let i=0; i<8; i++) {
    const run = new Regatta()
    const a = i*Math.PI/4
    steer(run,.08*Math.sin(a),-.08*Math.cos(a),1.4)
    assert.ok(Math.cos(run.heading-a) > .999)
  }
  const run = new Regatta()
  run.heading = Math.PI-.1
  steer(run,-.04,.25,.1)
  assert.ok(run.heading > Math.PI-.1 && run.bank>0)
})

test('at full speed the same tilt produces a wider turn', () => {
  const slow = new Regatta(), fast = new Regatta()
  fast.speed = MAX_SPEED
  for (const run of [slow,fast]) steer(run,.3,0,.25)
  assert.ok(slow.heading > fast.heading && fast.heading > 0)
  assert.ok(fast.z < slow.z)
})

test('a gate requires crossing between the buoys and a miss can be recovered', () => {
  const gate = gates[0]
  assert.ok(!crossedGate(gate,{x:7,z:-9},{x:7,z:-11}))
  assert.ok(!crossedGate(gate,{x:0,z:-9},{x:1,z:-9.9}))
  assert.ok(crossedGate(gate,{x:0,z:-12},{x:1,z:-9}))
  assert.ok(crossedGate(gate,{x:5,z:-9},{x:6.1,z:-11}))
  const run = new Regatta()
  run.z = -36
  steer(run,0,-.3,.7)
  assert.ok(run.z < gates[1].z)
  assert.equal(run.cleared,0)
})

test('a collectible deducts time only once', () => {
  const run = new Regatta()
  const star = run.stars[0]
  Object.assign(run,{x:star.x,z:star.z,elapsed:5})
  steer(run,0,0,.4)
  assert.ok(star.taken)
  assert.equal(run.bonuses,1)
  assert.equal(run.elapsed-run.time,BONUS)
})

test('a boat can turn away from shore and a lost boat returns to its last gate', () => {
  const run = new Regatta()
  run.heading = Math.PI/2
  steer(run,.3,0,2)
  assert.ok(run.impacts > 0 && run.speed < 1)
  const x = run.x
  steer(run,-.3,0,1.2)
  assert.ok(run.x < x-1)
  Object.assign(run,{cleared:3,x:1000,z:1000})
  run.step(STEP,{x:0,z:0})
  assert.equal(run.x,gates[2].x)
  assert.equal(run.z,gates[2].z)
  assert.equal(run.cleared,3)
  assert.equal(run.returns,1)
  assert.equal(run.speed,0)
})

test('traffic clears beaches, rocks, piers and gate buoys throughout its loop', () => {
  const run = new Regatta()
  const buoys = gates.flatMap(g => [-g.half,g.half].map(d => ({x:g.x+g.dx*d,z:g.z+g.dz*d,r:.85})))
  const hazards = [...islands,...rocks,...buoys]
  for (let t=0;t<18;t+=.05) {
    run.elapsed = t
    run.moveTraffic()
    for (const boat of run.traffic) {
      for (const {x,z,r} of hazards) assert.ok(Math.hypot(boat.x-x,boat.z-z) > r+2)
      for (const {x,z,w,d} of piers) {
        assert.ok(Math.hypot(Math.max(0,Math.abs(boat.x-x)-w/2),Math.max(0,Math.abs(boat.z-z)-d/2))>2)
      }
    }
  }
})

test('following the gate directions completes the circuit and freezes the score', () => {
  const run = new Regatta()
  for (let i=0;i<40/STEP && !run.finished;i++) {
    const x = run.gate.x-run.x, z = run.gate.z-run.z
    const k = FULL_TILT/Math.hypot(x,z)
    run.step(STEP,{x:x*k,z:z*k})
  }
  assert.equal(run.cleared,gates.length)
  assert.equal(run.impacts,0)
  assert.equal(run.returns,0)
  assert.ok(run.finished && run.time > 0)
  const {x,z,time} = run
  steer(run,.2,.1,1)
  assert.deepEqual([run.x,run.z,run.time],[x,z,time])
})
