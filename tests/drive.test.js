import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera, Vector3} from 'three'
import {Drive, STEP, MAX_SPEED, MIN_SPEED, HALF_ROAD, center, lanes} from '../src/road.js'
import {tiltCamera} from '../src/camera.js'

const level = {x:0,z:0}

function advance(run, seconds, tilt = level) {
  for (let i=0;i<Math.round(seconds/STEP);i++) run.step(STEP,tilt)
}

test('steering is proportional, crosses lane lines and stops at any position', () => {
  const slight = new Drive(), more = new Drive()
  advance(slight,.5,{x:.06,z:0})
  advance(more,.5,{x:.15,z:0})
  assert.ok(slight.x > 0 && slight.x < 1.75)
  assert.ok(more.x > 3.5)
  const position = slight.x
  advance(slight,.5,{x:-.02,z:.02})
  assert.equal(slight.x,position)
  assert.equal(slight.speed,96)
  advance(slight,.4,{x:-.18,z:0})
  assert.ok(slight.x < 0)
})

test('steer and accelerate together, coast at level, and brake within speed limits', () => {
  const run = new Drive()
  run.traffic = []
  run.next = Infinity // Keep new traffic out of the speed-limit test.
  advance(run,.2,{x:-.1,z:-.28})
  assert.ok(run.x < 0 && run.speed > 96)
  const {x,speed,distance} = run
  advance(run,.5)
  assert.equal(run.speed,speed)
  assert.equal(run.x,x)
  assert.ok(Math.abs(run.distance-distance-speed/7.2) < .00001)
  advance(run,3,{x:0,z:-.4})
  assert.equal(run.speed,MAX_SPEED)
  advance(run,3,{x:0,z:.4})
  assert.equal(run.speed,MIN_SPEED)
})

test('a brief brake buys enough time to reach the only open lane at top speed', () => {
  function dodge(brake) {
    const run = new Drive()
    run.speed = MAX_SPEED
    run.x = lanes[0]
    run.traffic = [0,1,2].map(lane => ({lane,z:-21}))
    run.next = Infinity
    advance(run,.35,{x:.2,z:brake ? .3 : 0})
    advance(run,.65,{x:.2,z:0})
    advance(run,.6)
    assert.ok(run.traffic.every(car => car.z > 3.9))
    return run.lives
  }
  assert.equal(dodge(false),2)
  assert.equal(dodge(true),3)
})

test('the guardrail follows the bend and slows a car pressing against it', () => {
  const run = new Drive()
  run.traffic = []
  advance(run,1,{x:.3,z:0})
  assert.equal(run.x,center(run.scroll)+HALF_ROAD-1)
  assert.ok(run.speed < 96)
  assert.equal(run.lives,3)
})

test('each crash costs one heart, gives brief protection and ends the run at zero', () => {
  const run = new Drive()
  const crash = () => {
    run.traffic = [{lane:1,z:-1}]
    run.x = center(run.scroll+1)-1.75
    run.step(STEP,level)
  }
  crash()
  assert.equal(run.lives,2)
  assert.ok(run.speed < 96)
  crash()
  assert.equal(run.lives,2)
  advance(run,2.2)
  crash()
  assert.equal(run.lives,1)
  advance(run,2.2)
  crash()
  assert.equal(run.lives,0)
  const score = run.distance
  advance(run,4,{x:.1,z:-.12})
  assert.equal(run.distance,score)
  assert.equal(new Drive().lives,3)
})

test('traffic leaves an open lane, spreads out, and recycles after passing', () => {
  const run = new Drive(() => .01)
  run.distance=2000
  run.traffic=[]
  for (let i=0; i<6000; i++) {
    run.protection=1
    run.step(STEP,{x:0,z:-.3})
    assert.ok(run.traffic.length <= 15)
  }
  const row = run.traffic.slice(-3)
  assert.equal(new Set(row.map(c => c.lane)).size, 3)
  assert.equal(new Set(row.map(c => c.z)).size, 1)
  assert.ok(run.traffic.every(c => c.z <= 22 && Number.isFinite(c.x)))
  assert.ok(run.next + row[0].z > 20)
})

test('tilt changes the perspective on raised car surfaces while the road stays fixed', () => {
  const camera = new PerspectiveCamera(35,.5,.1,160)
  function project(tilt,y) {
    tiltCamera(camera,55,-7,.415,tilt)
    camera.updateMatrixWorld()
    return new Vector3(2,y,-8).project(camera)
  }
  const lean = {x:.14,z:-.18}
  assert.ok(project(level,0).distanceTo(project(lean,0)) < 1e-10)
  const roof = project(level,1.3), shifted = project(lean,1.3)
  assert.ok(shifted.x > roof.x)
  assert.ok(shifted.y > roof.y)
})
