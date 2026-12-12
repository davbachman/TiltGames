import {Audio} from './audio.js'
import {Controls} from './controls.js'
import {Drive, STEP} from './road.js'
import {DriveView} from './drive-view.js'

const $ = id => document.getElementById(id)
const canvas = document.querySelector('canvas')
const controls = new Controls(canvas)
const audio = new Audio()
audio.bindButton($('audio'))
const startLabel = $('start').querySelector('span')
const touch = navigator.maxTouchPoints > 0
const motionTip = 'Tilt left or right to steer. Tip forward to accelerate or back to brake.'
const fallbackTip = 'Drag on the road to steer, speed up or brake.'
const recordKey = 'tiltdrive-best'
let best = 0
try { best = Number(localStorage.getItem(recordKey)) || 0 } catch {}
let run = new Drive()
let view, lastTime, accumulator = 0
let phase = 'ready'
let touchOnly = false
let awaitingReading = false
const dot = $('tilt').querySelector('span')

function stats() {
  const speed = String(run.lives ? Math.round(run.speed) : 0)
  const meters = Math.floor(run.distance).toLocaleString()
  if ($('speed').textContent !== speed) $('speed').textContent = speed
  if ($('meters').textContent !== meters) $('meters').textContent = meters
}

function hearts() {
  for (const [index,heart] of [...$('lives').children].entries()) {
    heart.classList.toggle('lost', index >= run.lives)
  }
  $('lives').setAttribute('aria-label',run.lives + (run.lives === 1 ? ' life' : ' lives'))
}

function showBest() {
  $('best').hidden = !best
  $('best').textContent = 'Best distance · ' + best.toLocaleString() + ' m'
}

function tiltReady() {
  awaitingReading = false
  touchOnly = false
  controls.zero = controls.sensor
  $('goal').textContent = 'Tilt to move the gold dot. Hold steady when you start.'
  $('input').textContent = motionTip
  startLabel.textContent = phase === 'paused' ? 'Resume' : 'Start drive'
  $('start').onclick = start
  $('alternate').textContent = 'Drive by touch'
  $('alternate').onclick = driveByTouch
}

// Keep the permission tap separate from audio, calibration and the race.
// The car stays parked until the player can verify the sensor or choose touch.
async function enableTilt() {
  awaitingReading = false
  const retry = Boolean(controls.motionProblem)
  if (retry) controls.disableMotion()
  const request = controls.enableMotion({driving:true,retry})
  $('start').disabled = $('alternate').disabled = true
  startLabel.textContent = 'Checking tilt'
  $('goal').textContent = 'Waiting for motion readings…'
  await request
  $('start').disabled = $('alternate').disabled = false
  controls.releasePointer = ''
  if (controls.usingMotion) return tiltReady()

  awaitingReading = controls.motionProblem === 'waiting'
  const messages = {
    unavailable: 'This browser does not offer motion controls.',
    denied: 'Motion access was denied for this site.',
    error: 'The browser couldn’t request motion access.',
    waiting: 'No motion readings yet. Try tilting your device.'
  }
  $('goal').textContent = messages[controls.motionProblem]
  $('input').textContent = controls.motionProblem === 'denied'
    ? 'Allow motion access for this site in your browser, then retry.'
    : 'Retry tilt or drag on the road to drive.'
  startLabel.textContent = 'Retry tilt'
  $('start').onclick = enableTilt
  $('alternate').textContent = 'Drive by touch'
  $('alternate').onclick = driveByTouch
}

function driveByTouch() {
  touchOnly = true
  awaitingReading = false
  start()
}

async function start() {
  if (phase === 'loading' || phase === 'playing') return
  if (phase === 'over') run = new Drive()
  phase = 'loading'
  $('start').disabled = true
  startLabel.textContent = 'Getting ready'
  const prepare = controls.startDrive({touchOnly})
  audio.unlock()
  await prepare
  $('start').onclick = start
  $('start').disabled = false
  $('panel').hidden = true
  $('pause').hidden = false
  $('notice').hidden = true
  phase = 'playing'
  hearts()
  stats()
  lastTime = performance.now()
  accumulator = 0
  if (document.hidden) return pause()
  audio.note(294,.22,.09,0,587,'triangle')
}

function stop() {
  audio.roll(0)
  controls.clear()
  controls.active = false
  $('pause').hidden = true
  $('notice').hidden = true
  $('neutral').hidden = true
  $('panel').hidden = false
  if (controls.usingMotion) $('input').textContent = 'Tilt active. Hold steady to reset your neutral tilt.'
  else if (touch) {
    $('input').textContent = fallbackTip
    $('alternate').textContent = 'Enable tilt'
    $('alternate').onclick = enableTilt
  }
  showBest()
}

function pause() {
  if (phase !== 'playing') return
  phase = 'paused'
  $('title').textContent = 'Paused'
  $('goal').textContent = 'Distance · ' + Math.floor(run.distance).toLocaleString() + ' m'
  startLabel.textContent = 'Resume'
  stop()
}

function finish() {
  phase = 'over'
  const score = Math.floor(run.distance)
  const record = score > best
  if (record) {
    best = score
    try { localStorage.setItem(recordKey, best) } catch {}
  }
  $('title').textContent = 'Game over'
  $('goal').textContent = (record ? 'New best · ' : 'Distance · ') + score.toLocaleString() + ' m'
  startLabel.textContent = 'Drive again'
  stop()
  $('best').hidden = record
  audio.note(294,.7,.2,.12,65,'triangle')
}

function play(dt) {
  const lives = run.lives
  accumulator += dt
  while (accumulator >= STEP) {
    controls.update(STEP)
    run.step(STEP,controls)
    accumulator -= STEP
  }
  stats()
  if (lives !== run.lives) {
    hearts()
    audio.note(130,.31,.24,0,40,'sawtooth')
    if (!run.lives) return finish()
    $('notice').textContent = 'Crash!'
    $('notice').hidden = false
  } else if (run.protection < 1.25) $('notice').hidden = true
  audio.roll(run.onEdge ? 5 : run.speed*.016)
  const origin = controls.trackpad || controls.stick
  $('neutral').hidden = !origin
  if (origin) {
    $('neutral').style.left = origin.left + 'px'
    $('neutral').style.top = origin.top + 'px'
  }
}

function frame(time) {
  const dt = Math.max(0,Math.min(.1,(time-lastTime)/1000))
  lastTime = time
  if (awaitingReading && controls.usingMotion) tiltReady()
  $('tilt').hidden = !controls.usingMotion
  if (controls.usingMotion && controls.zero) {
    const x = (controls.sensor.x-controls.zero.x)/.186
    const y = (controls.sensor.z-controls.zero.z)/.28
    const scale = 12/Math.max(1,Math.hypot(x,y))
    dot.style.transform = `translate(${x*scale}px,${y*scale}px)`
  }
  if (phase === 'playing') {
    play(dt)
    view.draw(run,controls)
  } else if (view.dirty) view.draw(run,controls)
  requestAnimationFrame(frame)
}

$('start').onclick = start
$('pause').onclick = pause
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !e.repeat) {
    if (phase === 'paused') $('start').click()
    else pause()
  }
})
window.addEventListener('blur', pause)
screen.orientation?.addEventListener('change', pause)
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })

try {
  view = new DriveView(canvas)
  view.draw(run,controls)
  if (touch) {
    $('keys').hidden = true
    $('goal').textContent = 'Allow motion access to steer with your device.'
    $('input').textContent = motionTip
    $('alternate').hidden = false
    $('alternate').onclick = driveByTouch
    $('start').onclick = enableTilt
  }
  showBest()
  startLabel.textContent = touch ? 'Enable tilt' : 'Start drive'
  $('start').disabled = false
  requestAnimationFrame(frame)
} catch (error) {
  console.error(error)
  $('start').hidden = $('instructions').hidden = true
  $('goal').textContent = 'Unable to load. Use a browser with WebGL 2 enabled.'
}
