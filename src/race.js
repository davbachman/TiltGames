import {Audio} from './audio.js'
import {Controls} from './controls.js'
import {requireTilt} from './tilt.js'

const $ = id => document.getElementById(id)

// Common race lifecycle. In particular, keep the motion request in its own
// tap before any audio work and wait for real readings before calibration.
export function mountRace(game) {
  const canvas = document.querySelector('canvas')
  const controls = new Controls()
  const audio = new Audio()
  audio.bindButton($('audio'))
  const label = $('start').querySelector('span')
  const dot = $('tilt').querySelector('span')
  const restart = $('restart')
  let run = new game.Run()
  let view, lastTime, accumulator = 0
  let phase = 'ready'
  let best = 0
  try { best = Number(localStorage.getItem(game.recordKey)) || 0 } catch {}

  function showBest() {
    $('best').hidden = !best
    $('best').textContent = game.bestLabel + ' · ' + game.format(best)
  }

  function tiltReady() {
    controls.calibrate()
    $('goal').textContent = 'Tilt to move the gold dot. Hold steady when you start.'
    label.textContent = game.startLabel
    $('start').onclick = start
  }

  function start() {
    if (phase === 'playing' || !controls.calibrate()) return
    if (phase === 'over') run = new game.Run()
    audio.unlock()
    $('panel').hidden = true
    $('pause').hidden = false
    $('notice').hidden = true
    phase = 'playing'
    game.stats(run,audio)
    lastTime = performance.now()
    accumulator = 0
    if (document.hidden) return pause()
    audio.note(294,.22,.09,0,587,'triangle')
  }

  function stop() {
    audio.roll(0)
    $('pause').hidden = true
    $('notice').hidden = true
    $('panel').hidden = false
    if (restart) restart.hidden = phase !== 'paused'
    $('input').textContent = 'Hold steady to reset your neutral tilt.'
    showBest()
  }

  function pause() {
    if (phase !== 'playing') return
    phase = 'paused'
    $('title').textContent = 'Paused'
    $('goal').textContent = game.pauseLabel(run)
    label.textContent = 'Resume'
    stop()
  }

  function finish() {
    phase = 'over'
    const score = game.score(run)
    const record = !best || game.improved(score,best)
    if (record) {
      best = score
      try { localStorage.setItem(game.recordKey, best) } catch {}
    }
    $('title').textContent = game.endTitle
    $('goal').textContent = (record ? 'New best · ' : game.scoreLabel + ' · ') + game.format(score)
    label.textContent = game.againLabel
    stop()
    $('best').hidden = record
    game.endSound(audio)
  }

  function play(dt) {
    accumulator += dt
    while (accumulator >= game.step) {
      controls.update(game.step)
      run.step(game.step,controls)
      accumulator -= game.step
    }
    game.stats(run,audio)
    if (game.finished(run)) return finish()
    const message = game.feedback(run,audio)
    if (message && $('notice').textContent !== message) $('notice').textContent = message
    $('notice').hidden = !message
  }

  function frame(time) {
    const dt = Math.max(0,Math.min(.1,(time-lastTime)/1000))
    lastTime = time
    $('tilt').hidden = !controls.sensor
    if (controls.sensor) {
      const x = (controls.sensor.x-controls.zero.x)/(game.fullTilt || .186)
      const y = (controls.sensor.z-controls.zero.z)/(game.fullTilt || .28)
      const scale = 12/Math.max(1,Math.hypot(x,y))
      dot.style.transform = `translate(${x*scale}px,${y*scale}px)`
    }
    if (phase === 'playing') {
      play(dt)
      view.draw(run,controls)
    } else if (view.dirty) view.draw(run,controls)
    requestAnimationFrame(frame)
  }

  $('pause').onclick = pause
  if (restart) restart.onclick = () => {
    if (phase !== 'paused') return
    phase = 'over'
    start()
  }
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
    view = new game.View(canvas,run)
    view.draw(run,controls)
    showBest()
    requireTilt(controls, $('goal'), tiltReady)
    requestAnimationFrame(frame)
  } catch (error) {
    console.error(error)
    $('start').hidden = $('input').hidden = true
    $('goal').textContent = 'Use a tilt-enabled phone or tablet with WebGL 2 to play.'
  }
}
