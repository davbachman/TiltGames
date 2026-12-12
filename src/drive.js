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

async function start(event) {
  const ready = phase === 'ready'
  if (phase === 'loading' || phase === 'playing') return
  if (phase === 'over') run = new Drive()
  phase = 'loading'
  $('start').disabled = true
  startLabel.textContent = 'Getting ready'
  audio.unlock()
  controls.releasePointer = event.pointerType || ''
  if (ready && touch) await controls.enableMotion()
  controls.clear()
  controls.calibrate()
  controls.active = true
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
  if (ready && touch && !controls.usingMotion) {
    $('notice').textContent = 'Drag to drive'
    $('notice').hidden = false
  }
}

function stop() {
  audio.roll(0)
  controls.clear()
  controls.active = false
  $('pause').hidden = true
  $('notice').hidden = true
  $('neutral').hidden = true
  $('panel').hidden = false
  if (touch) $('input').textContent = controls.usingMotion ? 'Hold steady to reset your neutral tilt.' : fallbackTip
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
  } else if (run.protection < 1.25 && run.distance > 44) $('notice').hidden = true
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
    $('goal').textContent = 'Hold steady at a comfortable angle to start.'
    $('input').textContent = motionTip
  }
  showBest()
  startLabel.textContent = 'Start drive'
  $('start').disabled = false
  requestAnimationFrame(frame)
} catch (error) {
  console.error(error)
  $('start').hidden = $('instructions').hidden = true
  $('goal').textContent = 'Unable to load. Use a browser with WebGL 2 enabled.'
}
