import {Game} from './scoring.js'
import {BallRelease, Controls} from './controls.js'
import {initPhysics, Lane, FULL_RACK, DT, DEFAULT_LEVEL} from './physics.js'
import {View} from './view.js'
import {Audio} from './audio.js'

const $ = id => document.getElementById(id)
const controls = new Controls($('playfield'))
const audio = new Audio()
const touch = navigator.maxTouchPoints > 0
const fallbackTip = touch ? 'Drag up and hold to roll. Drag sideways to steer.' : 'Use arrow keys or drag to tilt'
const difficulty = $('difficulty')
let game = new Game()
let lane, view, release
let phase = 'idle', remaining, outcome
let lastTime, accumulator = 0
let lastX = 0, lastZ = 0

function tip(text, mobile = false) {
  $('tip').querySelector('span').textContent = text
  $('tip').querySelector('svg').style.display = mobile ? '' : 'none'
}
function status(text) {
  $('status').hidden = !text
  $('status').textContent = text
}
function announce(text, kind = '') {
  const elem = $('announce')
  elem.hidden = !text
  elem.textContent = text
  elem.className = kind
  if (text) {
    for (const animation of elem.getAnimations()) animation.currentTime = 0
  }
}

for (const id of [7,8,9,10,4,5,6,2,3,1]) {
  const spot = document.createElement('span')
  spot.textContent = id
  $('diagram').append(spot)
}
function diagram(ids) {
  document.querySelector('.deck').classList.toggle('partial', ids.length < 10)
  $('diagram').setAttribute('aria-label','Standing pins ' + (ids.join(', ') || 'none'))
  for (const spot of $('diagram').children)
    spot.classList.toggle('down', !ids.includes(Number(spot.textContent)))
}
function hud() {
  $('frame').textContent = game.frame
  $('delivery').textContent = game.ball
  $('total').textContent = game.score
}
function fillSheet() {
  $('current-level').textContent = lane?.level ?? DEFAULT_LEVEL
  $('frames').replaceChildren()
  game.sheet.forEach(({marks, total}, i) => {
    const cell = document.createElement('div')
    cell.className = 'frame' + (game.index === i ? ' current' : '')
    const rolls = Array.from({length:i === 9 ? 3 : 2}, (_,j) => '<b>' + (marks[j] ?? '') + '</b>')
    cell.innerHTML = '<span>' + (i+1) + '</span><div class="marks">' + rolls.join('') +
      '</div><strong>' + (total ?? '') + '</strong>'
    $('frames').append(cell)
  })
  $('score-value').textContent = game.score
  $('new').hidden = phase === 'idle' || phase === 'loading'
}

function applyDifficulty() {
  const level = difficulty.querySelector(':checked').value
  if (lane?.level === level) return
  lane?.world.free()
  lane = new Lane(level)
  lane.onHit = (force,id) => audio.pin(force,id)
  $('app').dataset.level = level
  view.dirty = true
}

// Preview the selected sizes on the title screen. Keep a running game's
// physics and score intact until the player confirms a new game.
difficulty.onchange = () => {
  if (view && phase === 'idle' && !$('restart').open) applyDifficulty()
}

function setBall() {
  lane.rack(outcome?.reset ? FULL_RACK : remaining)
  view.dirty = true
  hud()
  diagram(lane.pins.map(pin => pin.id))
  release = new BallRelease()
  phase = 'waiting'
  accumulator = 0
  announce('')
  status('')
  controls.active = false
  controls.clear()
  controls.sync()
  $('release').hidden = false
  tip(controls.usingMotion ? 'Tilt forward to roll, sideways to steer' : fallbackTip, controls.usingMotion)
  lastTime = performance.now()
}
async function start() {
  $('start').hidden = true
  $('app').classList.add('in-game')
  $('reset-note').after(difficulty)
  applyDifficulty()
  if (phase === 'idle') {
    phase = 'loading'
    status('Getting ready')
    audio.unlock()
    await controls.enableMotion()
  }
  game = new Game()
  outcome = {reset:true}
  setBall()
}
$('start').onclick = start

function tapToRoll() {
  if (phase !== 'waiting' || $('release').hidden || document.hidden || document.querySelector('dialog[open]')) return
  release.tap($('countdown').checked)
  $('release').hidden = true
  lastTime = performance.now()
  updateRelease(0)
}
$('playfield').onclick = tapToRoll

function updateRelease(dt) {
  const count = release.update(dt)
  if (count === null) return
  const sensor = controls.usingMotion
  if (count > 0) {
    if ($('announce').textContent === String(count)) return
    audio.note(493,.13)
    announce(String(count),'count')
    status('Get ready')
    tip(sensor ? 'Tilt toward the pins to roll' : fallbackTip,sensor)
    return
  }
  phase = 'playing'
  controls.sync()
  controls.active = true
  announce('')
  audio.note(880,.26)
  status(sensor ? 'Tilt to roll' : 'Ready to roll')
  tip(sensor ? 'Lower the far edge to send the ball forward' : fallbackTip,sensor)
}

function resolveRoll() {
  phase = 'result'
  controls.active = false
  controls.clear()
  remaining = lane.standing()
  const count = lane.pins.length - remaining.length
  diagram(remaining)
  outcome = game.roll(count)
  $('total').textContent = game.score
  const label = outcome.mark === 'X' ? 'Strike!' : outcome.mark === '/' ? 'Spare!' :
    lane.gutter ? 'Gutter!' : count + (count === 1 ? ' pin' : ' pins')
  announce(label,outcome.mark ? 'win' : '')
  status(game.finished ? 'Game over' : game.ball === 1 ? 'Frame complete' : 'Ball ' + game.ball + ' next')
  tip(game.finished ? 'Final score · ' + game.score : 'Tap to roll when the next ball appears')
  if (outcome.mark) audio.celebrate()
  else audio.note(count ? 392 : 196,.24,.1,0,count ? 523 : 98)
  outcome.time = 0
  audio.roll(0)
}

function play(dt) {
  const wasMoving = lane.started
  const inGutter = lane.gutter
  accumulator += dt
  while (accumulator >= DT && !lane.finished) {
    lane.step(controls)
    accumulator -= DT
  }
  if (lane.started && !wasMoving) {
    status('Rolling')
    tip(controls.usingMotion ? 'Tilt left or right to steer' : 'Steer left or right to curve the ball')
  }
  if (lane.gutter && !inGutter) {
    status('In the gutter')
    tip('The next ball will wait for your tap')
    audio.note(150,.32,.21,0,56,'triangle')
  }
  if (lane.started) {
    audio.roll(lane.settling ? 0 : lane.speed)
    view.dirty = true
  }
  if (lane.finished) resolveRoll()
}

function frame(time) {
  const dt = Math.max(0,Math.min(0.10,(time - (lastTime ?? time))/1000))
  lastTime = time
  if (!document.querySelector('dialog[open]') && !document.hidden) {
    controls.update(dt)
    if (phase === 'waiting') updateRelease(dt)
    if (phase === 'playing') play(dt)
    if (phase === 'result') {
      outcome.time += dt
      if (outcome.time > 1.65) {
        if (!game.finished) setBall()
        else {
          phase = 'done'
          announce('')
          status('')
          $('app').classList.remove('in-game')
          $('console').prepend(difficulty)
          $('start').hidden = false
          $('start').querySelector('span').textContent = 'Play again'
          showDialog('sheet')
        }
      }
    }
  }
  if (view.dirty || Math.abs(lastX-controls.x) + Math.abs(lastZ-controls.z) > .0008) {
    view.draw(lane,controls)
    lastX = controls.x
    lastZ = controls.z
  }
  requestAnimationFrame(frame)
}

function pause() {
  controls.active = false
  controls.clear()
  audio.roll(0)
}
function resume() {
  if (document.hidden || document.querySelector('dialog[open]')) return
  if (phase === 'waiting') controls.sync()
  controls.active = phase === 'playing'
  lastTime = performance.now()
}
document.addEventListener('visibilitychange', () => document.hidden ? pause() : resume())
function showDialog(id) {
  if ($(id).open) return
  pause()
  if (id === 'sheet') {
    fillSheet()
    $('tab').setAttribute('aria-expanded','true')
  }
  $(id).showModal()
}
$('help').onclick = () => showDialog('guide')
$('tab').onclick = () => showDialog('sheet')
$('new').onclick = () => {
  $('reset-note').hidden = game.finished
  $('reset-note').after(difficulty)
  const selection = difficulty.querySelector(':checked')
  $('restart').onclose = () => {
    selection.checked = true
    if (phase === 'done') $('console').prepend(difficulty)
  }
  showDialog('restart')
}
function restart() {
  $('restart').onclose = null
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close()
  start()
}
$('confirm').onclick = restart
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('close', () => {
    if (dialog === $('sheet')) $('tab').setAttribute('aria-expanded','false')
    resume()
  })
  dialog.onclick = e => {
    const r = dialog.getBoundingClientRect()
    if (e.target.closest('.close') || (e.target === dialog &&
      (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom))) dialog.close()
  }
}
function swipe(el, direction, action) {
  let startY
  el.addEventListener('pointerdown', e => {
    startY = e.clientY
    if (el === $('tab')) el.setPointerCapture(e.pointerId)
  })
  el.addEventListener('pointerup', e => {
    if ((e.clientY - startY) * direction > 28) action()
  })
}
swipe($('tab'),1,() => { if (!$('sheet').open) showDialog('sheet') })
swipe($('sheet'),-1,() => $('sheet').close())
$('audio').onclick = () => {
  audio.enabled = !audio.enabled
  const label = audio.enabled ? 'Mute sound' : 'Enable sound'
  $('audio').title = label
  $('audio').setAttribute('aria-label',label)
  $('audio').querySelector('use').setAttribute('href',audio.enabled ? '#sound' : '#mute')
  if (audio.enabled) {audio.unlock(); audio.note(659)}
  else audio.roll(0)
}

async function init() {
  if (!touch) tip('Use arrow keys or drag to tilt')
  await initPhysics()
  view = new View($('scene'))
  applyDifficulty()
  view.draw(lane,controls)
  $('start').querySelector('span').textContent = 'Start game'
  $('start').disabled = false
  requestAnimationFrame(frame)
}
init().catch(error => {
  console.error(error)
  $('start').hidden = true
  status('Unable to load')
  tip('Reload in a browser with WebGL 2 enabled.')
})
