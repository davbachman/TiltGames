import {Audio} from './audio.js'
import {Controls} from './controls.js'

const $ = id => document.getElementById(id)

// Common race lifecycle. In particular, keep the motion request in its own
// tap before any audio work and wait for real readings before calibration.
export function mountRace(game) {
  const canvas = document.querySelector('canvas')
  const controls = new Controls(canvas, {radial:Boolean(game.fullTilt)})
  const audio = new Audio()
  audio.bindButton($('audio'))
  const touch = navigator.maxTouchPoints > 0
  const label = $('start').querySelector('span')
  const dot = $('tilt').querySelector('span')
  const restart = $('restart')
  let run = new game.Run()
  let view, lastTime, accumulator = 0
  let phase = 'ready'
  let touchOnly = false
  let awaitingReading = false
  let best = 0
  try { best = Number(localStorage.getItem(game.recordKey)) || 0 } catch {}

  function showBest() {
    $('best').hidden = !best
    $('best').textContent = game.bestLabel + ' · ' + game.format(best)
  }

  function tiltReady() {
    awaitingReading = false
    touchOnly = false
    controls.zero = controls.sensor
    $('goal').textContent = 'Tilt to move the gold dot. Hold steady when you start.'
    $('input').textContent = game.motionTip
    label.textContent = phase === 'paused' ? 'Resume' : game.startLabel
    $('start').onclick = start
    $('alternate').textContent = game.touchLabel
    $('alternate').onclick = byTouch
  }

  async function enableTilt() {
    awaitingReading = false
    const retry = Boolean(controls.motionProblem)
    if (retry) controls.disableMotion()
    const request = controls.enableMotion({driving:true,retry})
    if (restart) restart.disabled = true
    $('start').disabled = $('alternate').disabled = true
    label.textContent = 'Checking tilt'
    $('goal').textContent = 'Waiting for motion readings…'
    await request
    if (restart) restart.disabled = false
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
      : game.fallbackTip
    label.textContent = 'Retry tilt'
    $('start').onclick = enableTilt
    $('alternate').textContent = game.touchLabel
    $('alternate').onclick = byTouch
  }

  function byTouch() {
    touchOnly = true
    awaitingReading = false
    start()
  }

  async function start() {
    if (phase === 'loading' || phase === 'playing') return
    if (phase === 'over') run = new game.Run()
    phase = 'loading'
    $('start').disabled = true
    label.textContent = 'Getting ready'
    const prepare = controls.startDrive({touchOnly})
    audio.unlock()
    await prepare
    $('start').onclick = start
    $('start').disabled = false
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
    controls.clear()
    controls.active = false
    $('pause').hidden = true
    $('notice').hidden = true
    $('neutral').hidden = true
    $('panel').hidden = false
    if (restart) restart.hidden = phase !== 'paused'
    if (controls.usingMotion) $('input').textContent = 'Tilt active. Hold steady to reset your neutral tilt.'
    else if (touch) {
      $('input').textContent = game.fallbackTip
      $('alternate').textContent = 'Enable tilt'
      $('alternate').onclick = enableTilt
    }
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

  $('start').onclick = start
  $('pause').onclick = pause
  if (restart) restart.onclick = () => {
    awaitingReading = false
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
    if (touch) {
      $('keys').hidden = true
      $('goal').textContent = game.permissionTip
      $('input').textContent = game.motionTip
      $('alternate').hidden = false
      $('alternate').onclick = byTouch
      $('start').onclick = enableTilt
    }
    showBest()
    label.textContent = touch ? 'Enable tilt' : game.startLabel
    $('start').disabled = false
    requestAnimationFrame(frame)
  } catch (error) {
    console.error(error)
    $('start').hidden = $('instructions').hidden = true
    $('goal').textContent = 'Unable to load. Use a browser with WebGL 2 enabled.'
  }
}
