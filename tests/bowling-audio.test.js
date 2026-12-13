import test from 'node:test'
import assert from 'node:assert/strict'
import {BowlingAudio} from '../src/bowling-audio.js'

function hit() {
  const audio = new BowlingAudio()
  const sounds = []
  audio.mix = {}
  audio.voice = (name,x,gain,rate,delay) => sounds.push({name,x,gain,delay})
  const lane = {
    ball:{translation:()=>({x:0,z:-2})},
    settling:true,
    contacts:[
      {kind:'ball',impulse:5,x:-.1,time:2},
      {kind:'pin',impulse:3,x:.2,time:2.01},
      {kind:'pin',impulse:3,x:.3,time:2.01},
      {kind:'pin',impulse:1,x:.4,time:2.02}
    ]
  }
  return {audio,lane,sounds}
}

test('the clatter plays once with spatial and timing cues and softer secondary hits', () => {
  const {audio,lane,sounds} = hit()
  audio.roll(lane)
  audio.roll(lane)
  assert.deepEqual(sounds.map(s => s.name),['ball','pin','pin','pin'])
  assert.deepEqual(sounds.map(s => s.x),[-.1,.2,.3,.4])
  const [ball,pin,together,soft] = sounds
  assert.equal(ball.delay,0)
  assert.ok(pin.delay > 0 && together.delay > pin.delay && together.delay < soft.delay)
  assert.ok(pin.gain > together.gain && pin.gain > soft.gain)
})

test('muted collisions never replay when sound returns', () => {
  const {audio,lane,sounds} = hit()
  audio.enabled = false
  audio.roll(lane)
  audio.enabled = true
  audio.roll(lane)
  assert.deepEqual(sounds,[])
})
