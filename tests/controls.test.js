import test from 'node:test'
import assert from 'node:assert/strict'
import {gravity, BallRelease} from '../src/controls.js'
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
