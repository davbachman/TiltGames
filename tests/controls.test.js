import test from 'node:test'
import assert from 'node:assert/strict'
import {gravity, BallRelease, Controls} from '../src/controls.js'
test('tilting the far edge down accelerates up the lane in each orientation', () => {
  for (const coords of [[-15,0,0],[0,15,90],[15,0,180],[0,-15,270]]) {
    const {x,z} = gravity(...coords)
    assert.ok(Math.abs(x)<1e-6)
    assert.ok(z < -0.25)
  }
  assert.ok(gravity(0,15).x > 0.2)
})

test('each ball waits indefinitely for a tap and releases immediately by default', () => {
  for (let ball = 1; ball <= 2; ball++) {
    const release = new BallRelease()
    assert.equal(release.update(20), null)
    release.tap()
    assert.equal(release.update(0), 0)
    release.tap(true)
    assert.equal(release.update(1), 0)
  }
})

test('an optional countdown starts on tap and cannot be restarted by another tap', () => {
  const release = new BallRelease()
  assert.equal(release.update(5), null)
  release.tap(true)
  assert.equal(release.update(0), 3)
  assert.equal(release.update(1), 2)
  release.tap(true)
  assert.equal(release.update(1), 1)
  assert.equal(release.update(1), 0)
})

function playfield(t) {
  const surface = new EventTarget()
  globalThis.window = Object.assign(new EventTarget(), {innerHeight: 800})
  t.after(() => { delete globalThis.window })
  const controls = new Controls(surface)
  const pointer = (type, x, y, pointerType = 'mouse') => {
    surface.dispatchEvent(Object.assign(new Event('pointer' + type), {
      clientX:x, clientY:y, pointerId:1, pointerType, isPrimary:true,
      buttons:type === 'down' ? 1 : 0, button:0
    }))
  }
  const release = pointerType => {
    pointer('down', 500, 400, pointerType)
    pointer('up', 500, 400, pointerType)
    controls.sync()
    controls.active = true
  }
  return {controls, pointer, release}
}

test('a button-free slide tilts from the release point and holds until recentered', t => {
  const {controls, pointer, release} = playfield(t)
  pointer('move', 400, 250)
  controls.update(1)
  assert.equal(controls.z, 0)
  release()
  pointer('move', 500, 335)
  controls.update(1)
  assert.ok(Math.abs(controls.z + .2) < 1e-5)
  pointer('move', 565, 270)
  controls.update(1)
  assert.ok(controls.x > .08 && controls.z < -.39)
  controls.update(3)
  assert.ok(controls.x > .08 && controls.z < -.39)
  pointer('move', 435, 465)
  controls.update(1)
  assert.ok(controls.x < -.08 && controls.z > .19)
  pointer('move', 500, 400)
  controls.update(1)
  assert.ok(Math.hypot(controls.x,controls.z) < 1e-5)
})

test('leaving the lane, pressing arrow keys, and pausing clear trackpad tilt', t => {
  const {controls, pointer, release} = playfield(t)
  release()
  pointer('move', 500, 300)
  pointer('leave', 500, 50)
  assert.equal(controls.trackpad, null)
  pointer('move', 600, 200)
  controls.update(1)
  assert.equal(controls.z, 0)
  pointer('move', 600, 300)
  window.dispatchEvent(Object.assign(new Event('keydown'), {key:'ArrowUp'}))
  controls.update(1)
  assert.ok(controls.z < -.33)
  window.dispatchEvent(Object.assign(new Event('keyup'), {key:'ArrowUp'}))
  assert.equal(controls.trackpad, null)
  pointer('move', 400, 200)
  pointer('move', 400, 120)
  controls.clear()
  assert.equal(controls.trackpad, null)
  controls.update(1)
  assert.ok(Math.abs(controls.z) < 1e-5)
})

test('on a device with both inputs the release gesture selects trackpad or motion', t => {
  const {controls, pointer, release} = playfield(t)
  controls.motion = true
  controls.sensor = {x:.1, z:.25}
  release('mouse')
  assert.equal(controls.z, 0)
  pointer('move', 500, 270)
  controls.update(1)
  assert.ok(controls.z < -.39)
  controls.active = false
  controls.clear()
  release('touch')
  pointer('move', 500, 270, 'mouse')
  controls.update(1)
  assert.equal(controls.trackpad, null)
  assert.equal(controls.z, .25)
})

test('driving calibration is relative to the starting pose, including a late sensor', async t => {
  const {controls} = playfield(t)
  controls.motion = true
  await controls.startDrive()
  controls.sensor = gravity(25,4)
  controls.update(1)
  assert.equal(controls.x,0)
  assert.equal(controls.z,0)
  controls.sensor = gravity(12,-10)
  controls.update(1)
  assert.ok(controls.x < -.2)
  assert.ok(controls.z < -.2)
  await controls.startDrive()
  controls.update(1)
  assert.equal(controls.x,0)
  assert.equal(controls.z,0)
  window.dispatchEvent(Object.assign(new Event('keydown'), {key:'ArrowRight'}))
  controls.update(1)
  assert.ok(Math.abs(controls.x-.14)<1e-5)
  assert.equal(controls.z,0)
})

test('mouse events cannot disable tilt when starting or resuming a drive', async t => {
  const {controls, pointer} = playfield(t)
  globalThis.screen = {orientation:{angle:0}}
  t.after(() => { delete globalThis.screen })
  let requests = 0
  window.DeviceOrientationEvent = {
    async requestPermission() { requests++; return 'granted' }
  }
  const tilt = (beta,gamma) => {
    window.dispatchEvent(Object.assign(new Event('deviceorientation'), {beta,gamma}))
    controls.update(1)
  }

  pointer('down',100,200,'mouse')
  pointer('up',100,200,'mouse')
  await controls.startDrive()
  tilt(18,0)
  assert.ok(controls.usingMotion)
  assert.equal(controls.z,0)
  tilt(2,8)
  assert.ok(controls.x > .1 && controls.z < -.2)

  controls.active = false
  pointer('down',100,200,'mouse')
  await controls.startDrive()
  assert.equal(requests,1)
  assert.equal(controls.x,0)
  assert.equal(controls.z,0)
  tilt(20,-5)
  assert.ok(controls.x < -.1 && controls.z > .2)
})
