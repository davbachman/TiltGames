import test from 'node:test'
import assert from 'node:assert/strict'
import {Audio} from '../src/audio.js'

// Simulate Safari's session and permission states. Browser tests exercise
// the actual Web Audio graph.
function soundPage(t, muted = false) {
  t.mock.timers.enable({apis:['setTimeout']})
  const session = {type:'auto'}
  const button = {setAttribute(){},querySelector(){return this}}
  const store = new Map([['tiltgames-muted',muted ? 'yes' : 'no']])
  const page = Object.assign(new EventTarget(),{
    hidden:false, body:{append(){}}, createElement:()=>({setAttribute(){}})
  })
  const contexts = []
  class Context {
    state = 'running'
    currentTime = 0
    sessionAtStart = session.type
    constructor() { contexts.push(this) }
    createGain() { return {connect:node=>node,gain:{setTargetAtTime(){}}} }
    createDynamicsCompressor() { return {connect(){}} }
    async resume() {
      if (this.denied) throw new Error('User gesture required')
      this.state = 'running'
      this.onstatechange()
    }
  }
  const browser = Object.assign(new EventTarget(),{AudioContext:Context})
  const globals = {
    document:page, window:browser, navigator:{audioSession:session},
    localStorage:{getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)}
  }
  for (const [key,value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(() => {
      if (previous) Object.defineProperty(globalThis,key,previous)
      else delete globalThis[key]
    })
  }
  const audio = new Audio()
  const notes = []
  audio.note = hz => notes.push(hz)
  audio.bindButton(button)
  const visible = show => {
    page.hidden = !show
    page.dispatchEvent(new Event('visibilitychange'))
  }
  return {audio,session,contexts,button,notes,visible,store}
}

test('media playback begins on a gesture and releases on mute or backgrounding', t => {
  const {audio,session,contexts,button,visible} = soundPage(t)
  assert.equal(session.type,'auto')
  assert.equal(contexts.length,0)
  audio.unlock()
  assert.equal(contexts[0].sessionAtStart,'playback')
  visible(false)
  assert.equal(session.type,'auto')
  audio.ctx.state = 'interrupted'
  visible(true)
  assert.equal(audio.ctx.state,'running')
  assert.equal(session.type,'playback')
  button.onclick()
  assert.equal(session.type,'auto')
  visible(false)
  visible(true)
  assert.equal(session.type,'auto')
  assert.equal(button.title,'Enable sound')
})

test('a blocked resume offers a retry and one speaker tap restores playback', async t => {
  const {audio,button,notes,visible,store} = soundPage(t)
  audio.unlock()
  visible(false)
  audio.ctx.state = 'suspended'
  audio.ctx.denied = true
  visible(true)
  await Promise.resolve()
  t.mock.timers.tick(1000)
  assert.equal(button.title,'Retry sound')
  assert.match(audio.message.textContent,/resume sound/)
  assert.deepEqual(notes,[])
  audio.ctx.denied = false
  button.onclick()
  assert.equal(audio.ctx.state,'running')
  assert.equal(button.title,'Mute sound')
  assert.equal(store.get('tiltgames-muted'),'no')
  assert.deepEqual(notes,[523,784])
  assert.equal(audio.message.textContent,'Sound on')
})

test('a saved mute persists until enabled, even without the Audio Session API', t => {
  const {audio,button,contexts,notes} = soundPage(t,true)
  delete navigator.audioSession
  audio.unlock()
  assert.equal(contexts.length,0)
  assert.match(audio.message.textContent,/off/)
  button.onclick()
  assert.equal(contexts.length,1)
  assert.deepEqual(notes,[523,784])
})

test('a failed audio context can recover and a closed context is rebuilt', t => {
  const {audio,button,contexts,notes} = soundPage(t)
  const Context = window.AudioContext
  delete window.AudioContext
  audio.unlock()
  assert.equal(button.title,'Retry sound')
  window.webkitAudioContext = Context
  button.onclick()
  assert.equal(button.title,'Mute sound')
  audio.ctx.state = 'closed'
  audio.ctx.onstatechange()
  button.onclick()
  assert.equal(contexts.length,2)
  assert.deepEqual(notes,[523,784,523,784])
})
