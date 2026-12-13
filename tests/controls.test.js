import test from 'node:test'
import assert from 'node:assert/strict'
import {requireTilt} from '../src/tilt.js'
import {gravity, BallRelease, Controls} from '../src/controls.js'

test('tilting the far edge down accelerates up the lane in each orientation', () => {
  for (const coords of [[-15,0,0],[0,15,90],[15,0,180],[0,-15,270]]) {
    const {x,z} = gravity(...coords)
    assert.ok(Math.abs(x)<1e-6)
    assert.ok(z < -0.25)
  }
  assert.ok(gravity(0,15).x > 0.2)
})

test('each ball needs a fresh forward tilt after returning to level', () => {
  for (let ball = 1; ball <= 2; ball++) {
    const release = new BallRelease()
    assert.equal(release.update(20,-.3), null)
    assert.equal(release.update(1,-.06), null)
    assert.equal(release.armed, false)
    assert.equal(release.update(1,0), null)
    assert.equal(release.armed, true)
    assert.equal(release.update(1,-.06), null)
    assert.equal(release.update(0,-.2), 0)
  }
})

test('the optional countdown starts once, even if the phone levels again', () => {
  const release = new BallRelease()
  assert.equal(release.update(5,0,true), null)
  assert.equal(release.update(0,-.2,true), 3)
  assert.equal(release.update(1,0,true), 2)
  assert.equal(release.update(1,-.2,true), 1)
  assert.equal(release.update(1,-.2,true), 0)
})

function device(t) {
  globalThis.window = new EventTarget()
  t.after(() => { delete globalThis.window })
  return new Controls()
}

function emit(name, data) {
  window.dispatchEvent(Object.assign(new Event(name), data))
}
const tilt = (beta,gamma) => emit('deviceorientation',{beta,gamma})
const acceleration = (x,y,z) => emit('devicemotion',{accelerationIncludingGravity:{x,y,z}})

test('neither pointing devices nor keys can substitute for or override motion', async t => {
  const controls = device(t)
  window.DeviceOrientationEvent = {}
  await controls.enableMotion()
  function trySteering() {
    for (const pointerType of ['touch','mouse','pen']) {
      emit('pointerdown',{pointerType,isPrimary:true,button:0,clientX:10,clientY:100})
      emit('pointermove',{pointerType,clientX:200,clientY:0})
      emit('pointerup',{pointerType,button:0,clientX:200,clientY:0})
      emit('pointermove',{pointerType,buttons:0,clientX:100,clientY:200})
    }
    emit('keydown',{key:'ArrowRight'})
    emit('keydown',{key:'ArrowUp'})
    controls.update(1)
  }
  trySteering()
  assert.equal(controls.sensor,null)
  assert.equal(controls.calibrate(),false)
  assert.equal(controls.x,0)
  assert.equal(controls.z,0)
  tilt(0,0)
  assert.equal(controls.calibrate(),true)
  tilt(20,-10)
  trySteering()
  assert.ok(controls.x < -.1 && controls.z > .3)
})

test('starting and resuming calibrate relative tilt without requesting access again', async t => {
  const controls = device(t)
  let requests = 0
  window.DeviceOrientationEvent = {
    async requestPermission() { requests++; return 'granted' }
  }
  await controls.enableMotion()
  assert.equal(controls.calibrate(),false)
  tilt(25,4)
  assert.equal(controls.calibrate(),true)
  controls.update(1)
  assert.equal(controls.x,0)
  assert.equal(controls.z,0)
  tilt(12,-10)
  controls.update(1)
  assert.ok(controls.x < -.2 && controls.z < -.2)
  controls.calibrate()
  controls.update(1)
  assert.equal(controls.x,0)
  assert.equal(controls.z,0)
  assert.equal(requests,1)
})

test('bowling uses absolute gravity at the moment of release', async t => {
  const controls = device(t)
  window.DeviceOrientationEvent = {}
  await controls.enableMotion()
  tilt(-18,5)
  controls.sync()
  assert.equal(controls.x,gravity(-18,5).x)
  assert.equal(controls.z,gravity(-18,5).z)
})

test('permission is requested during the tap and a retry can use DeviceMotion', async t => {
  const controls = device(t)
  const requests = []
  window.DeviceOrientationEvent = {
    requestPermission() { requests.push('orientation'); return Promise.resolve('denied') }
  }
  window.DeviceMotionEvent = {
    requestPermission() { requests.push('motion'); return Promise.resolve('granted') }
  }
  const first = controls.enableMotion()
  assert.deepEqual(requests,['orientation'])
  assert.equal(await first,'denied')
  acceleration(1,2,-9.5)
  assert.equal(controls.sensor,null)
  await controls.enableMotion(true)
  assert.deepEqual(requests,['orientation','motion'])
  acceleration(1,2,-9.5)
  assert.equal(controls.calibrate(),true)
})

test('gravity-only devices support both sign conventions, calibration and landscape', async t => {
  for (const sign of [-1,1]) {
    const controls = device(t)
    window.DeviceMotionEvent = {}
    await controls.enableMotion()
    acceleration(null,null,null)
    acceleration(0,0,0)
    assert.equal(controls.sensor,null)
    window.orientation = 0
    acceleration(0,0,9.8*sign)
    controls.calibrate()
    acceleration(-1*sign,-2*sign,9.5*sign)
    controls.update(1)
    assert.ok(controls.x > .09 && controls.z < -.19)
    window.orientation = 90
    acceleration(-2*sign,sign,9.5*sign)
    controls.update(1)
    assert.ok(controls.x > .09 && controls.z < -.19)
  }
})

test('valid orientation readings take priority over accelerometer noise', async t => {
  const controls = device(t)
  window.DeviceOrientationEvent = {}
  window.DeviceMotionEvent = {}
  await controls.enableMotion()
  tilt(20,-10)
  acceleration(2,0,-9.5)
  assert.deepEqual(controls.sensor,gravity(20,-10))
})

function setup(t) {
  const controls = device(t)
  const label = {}, message = {}
  const button = {querySelector:()=>label}
  globalThis.document = {getElementById:()=>button}
  t.after(() => { delete globalThis.document })
  let starts = 0
  const connect = () => requireTilt(controls, message, () => { starts++ })
  return {button, label, message, connect, starts:()=>starts}
}

test('a browser with no motion APIs shows the device requirement and hides start', t => {
  const ui = setup(t)
  ui.connect()
  assert.match(ui.message.textContent,/tilt-enabled phone or tablet/)
  assert.equal(ui.button.hidden,true)
  assert.equal(ui.starts(),0)
})

test('access errors and denials allow retry without unlocking play', async t => {
  const ui = setup(t)
  window.DeviceOrientationEvent = {async requestPermission() { throw new Error('No user gesture') }}
  ui.connect()
  await ui.button.onclick()
  assert.match(ui.message.textContent,/request motion access/)
  assert.equal(ui.label.textContent,'Retry tilt')
  window.DeviceOrientationEvent.requestPermission = async () => 'denied'
  await ui.button.onclick()
  tilt(15,5)
  assert.match(ui.message.textContent,/Allow motion access/)
  assert.match(ui.message.textContent,/tilt-enabled phone or tablet/)
  assert.equal(ui.starts(),0)
})

test('granting permission alone cannot unlock play, but a late valid reading can', async t => {
  t.mock.timers.enable({apis:['setTimeout']})
  const ui = setup(t)
  window.DeviceOrientationEvent = {async requestPermission() { return 'granted' }}
  ui.connect()
  await ui.button.onclick()
  assert.equal(ui.button.disabled,true)
  tilt(null,null)
  tilt(15,NaN)
  acceleration(0,0,0)
  t.mock.timers.tick(2500)
  assert.equal(ui.starts(),0)
  assert.equal(ui.label.textContent,'Retry tilt')
  assert.match(ui.message.textContent,/tilt-enabled phone or tablet/)
  tilt(0,0)
  tilt(5,5)
  assert.equal(ui.starts(),1)
  assert.equal(ui.button.disabled,false)
})
