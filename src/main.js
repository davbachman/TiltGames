import {Game} from './scoring.js'
import {requireTilt} from './tilt.js'
import {BallRelease, Controls} from './controls.js'
import {initPhysics, Lane, FULL_RACK, DT} from './physics.js'
import {View} from './view.js'
import {Audio} from './audio.js'

const $ = id => document.getElementById(id)
const controls = new Controls()
const audio = new Audio()
let game = new Game()
let lane, view, release
let phase = 'idle', remaining, outcome
let lastTime, accumulator = 0
let lastX = 0, lastZ = 0

function tip(text) {
  $('tip').querySelector('span').textContent = text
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
  $('new').hidden = phase === 'idle'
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
  controls.sync()
  status('Level your device')
  lastTime = performance.now()
}

function start() {
  if (!controls.sensor) return
  $('start').hidden = true
  $('app').classList.add('in-game')
  audio.unlock()
  game = new Game()
  outcome = {reset:true}
  setBall()
}

function updateRelease(dt) {
  const armed = release.armed
  const count = release.update(dt, controls.z, $('countdown').checked)
  if (count === null) {
    if (!armed && release.armed) status('Tilt forward to roll')
    return
  }
  if (count > 0) {
    if ($('announce').textContent === String(count)) return
    audio.note(493,.13)
    announce(String(count),'count')
    status('Get ready')
    return
  }
  phase = 'playing'
  controls.sync()
  announce('')
  audio.note(880,.26)
  status('Tilt forward to roll')
}

function resolveRoll() {
  phase = 'result'
  remaining = lane.standing()
  const count = lane.pins.length - remaining.length
  diagram(remaining)
  outcome = game.roll(count)
  $('total').textContent = game.score
  const label = outcome.mark === 'X' ? 'Strike!' : outcome.mark === '/' ? 'Spare!' :
    lane.gutter ? 'Gutter!' : count + (count === 1 ? ' pin' : ' pins')
  announce(label,outcome.mark ? 'win' : '')
  status(game.finished ? 'Game over' : game.ball === 1 ? 'Frame complete' : 'Ball ' + game.ball + ' next')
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
  }
  if (lane.gutter && !inGutter) {
    status('In the gutter')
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
          tip('Final score · ' + game.score)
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
  audio.roll(0)
}
function resume() {
  if (document.hidden || document.querySelector('dialog[open]')) return
  if (phase === 'waiting') controls.sync()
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
$('new').onclick = () => game.finished ? restart() : showDialog('restart')
function restart() {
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
audio.bindButton($('audio'))

async function init() {
  await initPhysics()
  view = new View($('scene'))
  lane = new Lane()
  lane.onHit = (force,id) => audio.pin(force,id)
  view.draw(lane,controls)
  requireTilt(controls, $('tip').querySelector('span'), () => {
    tip('Level your device, then tilt forward to roll.')
    $('start').querySelector('span').textContent = 'Start game'
    $('start').onclick = start
  })
  requestAnimationFrame(frame)
}
init().catch(error => {
  console.error(error)
  $('start').hidden = true
  status('Unable to load')
  tip('Use a tilt-enabled phone or tablet with WebGL 2 to play.')
})
