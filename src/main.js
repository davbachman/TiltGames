import {Match} from './scoring.js'
import {requireTilt} from './tilt.js'
import {BallRelease, Controls} from './controls.js'
import {initPhysics, Lane, FULL_RACK, DT} from './physics.js'
import {View} from './view.js'
import {Audio} from './audio.js'

const $ = id => document.getElementById(id)
const controls = new Controls()
const audio = new Audio()
let match = new Match()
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
function scores() {
  $('total').textContent = match.players[0].score
  if (match.players.length === 2) $('total2').textContent = match.players[1].score
}

function hud() {
  const pair = match.players.length === 2
  const game = match.current
  $('frame').textContent = game.frame
  $('delivery').textContent = game.ball
  $('second').hidden = !pair
  const label = $('first').querySelector('.label')
  label.textContent = pair ? 'P1' : 'Score'
  label.setAttribute('aria-label', pair ? 'Player 1' : 'Score')
  $('app').classList.toggle('pair',pair)
  $('app').dataset.player = match.active + 1
  for (const [i,id] of ['first','second'].entries()) {
    $(id).setAttribute('aria-current', pair && match.active === i && !match.finished)
  }
  scores()
}

function result() {
  if (match.players.length === 1) return 'Final score · ' + match.current.score
  const winner = match.winner
  return winner === null ? 'It’s a tie!' : 'Player ' + (winner + 1) + ' wins!'
}

function fillSheet() {
  const pair = match.players.length === 2
  $('sheet').classList.toggle('pair',pair)
  $('score-title').textContent = pair && match.finished ? result() : 'Score sheet'
  $('cards').replaceChildren()
  match.players.forEach((game,player) => {
    const card = document.createElement('section')
    card.dataset.player = player + 1
    const active = player === match.active && !match.finished
    if (pair) {
      const heading = document.createElement('h3')
      heading.innerHTML = '<span class="resin" aria-hidden="true"></span>Player ' + (player+1) +
        (active ? '<small>Up now</small>' : '') + '<strong>' + game.score + '</strong>'
      card.append(heading)
    }
    const frames = document.createElement('div')
    frames.className = 'frames'
    game.sheet.forEach(({marks,total}, i) => {
      const cell = document.createElement('div')
      cell.className = 'frame' + (active && game.index === i ? ' current' : '')
      const rolls = Array.from({length:i === 9 ? 3 : 2}, (_,j) => '<b>' + (marks[j] ?? '') + '</b>')
      cell.innerHTML = '<span>' + (i+1) + '</span><div class="marks">' + rolls.join('') +
        '</div><strong>' + (total ?? '') + '</strong>'
      frames.append(cell)
    })
    card.append(frames)
    $('cards').append(card)
  })
  $('solo-total').hidden = pair
  $('score-value').textContent = match.current.score
  $('new').hidden = phase === 'idle'
  $('new').querySelector('span').textContent = match.finished ? 'Play again' : 'New game'
}

function setup(size) {
  const resetLane = phase !== 'idle'
  match = new Match(size)
  phase = 'idle'
  for (const [i,button] of Array.from($('mode').children).entries()) {
    button.setAttribute('aria-pressed', i+1 === size)
  }
  $('app').classList.remove('in-game')
  $('handoff').hidden = true
  announce('')
  status('')
  hud()
  if (resetLane) {
    lane.rack(FULL_RACK)
    view.setPlayer(0)
    diagram(FULL_RACK)
  }
  if (controls.sensor) {
    $('start').hidden = false
    $('start').querySelector('span').textContent = 'Start game'
    tip(size === 2 ? 'Share one device. Take turns after each frame.' : 'Level your device, then tilt forward to roll.')
  }
}

for (const [i,button] of Array.from($('mode').children).entries()) {
  button.onclick = () => setup(i+1)
}

function ready() {
  $('handoff').hidden = true
  release = new BallRelease()
  phase = 'waiting'
  accumulator = 0
  controls.sync()
  status('Level your device')
  lastTime = performance.now()
}
$('ready').onclick = ready

function setBall() {
  lane.rack(outcome.reset ? FULL_RACK : remaining)
  view.setPlayer(match.active)
  hud()
  diagram(lane.pins.map(pin => pin.id))
  announce('')
  if (!outcome.handoff) return ready()

  // Re-arm the tilt release only after the next bowler has the device.
  phase = 'handoff'
  status('')
  $('next-frame').textContent = 'Frame ' + match.current.frame + ' of 10'
  $('next-player').textContent = 'Pass to Player ' + (match.active + 1)
  $('handoff').hidden = false
  $('ready').focus({preventScroll:true})
  audio.turn(match.active)
}

function start() {
  if (!controls.sensor) return
  $('start').hidden = true
  $('app').classList.add('in-game')
  audio.unlock()
  match = new Match(match.players.length)
  outcome = {reset:true}
  setBall()
  audio.turn(0)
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
  audio.impact(410,.55,.22)
  audio.note(880,.18,.05)
  status('Tilt forward to roll')
}

function resolveRoll() {
  phase = 'result'
  remaining = lane.standing()
  const count = lane.pins.length - remaining.length
  diagram(remaining)
  const game = match.current
  outcome = match.roll(count)
  scores()
  const label = outcome.mark === 'X' ? 'Strike!' : outcome.mark === '/' ? 'Spare!' :
    lane.gutter ? 'Gutter!' : count + (count === 1 ? ' pin' : ' pins')
  announce(label,outcome.mark ? 'win' : '')
  status(match.finished ? 'Game over' : outcome.handoff ? 'Player ' + (match.active+1) + ' next' :
    game.ball === 1 ? 'Frame complete' : 'Ball ' + game.ball + ' next')
  if (outcome.mark) audio.celebrate()
  else audio.note(count ? 392 : 196,.24,.1,0,count ? 523 : 98)
  outcome.time = 0
  audio.stop()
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
        if (!match.finished) setBall()
        else {
          phase = 'done'
          hud()
          announce('')
          status('')
          $('app').classList.remove('in-game')
          tip(result())
          audio.celebrate()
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
  audio.stop()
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
$('new').onclick = () => {
  if (match.finished) {
    $('sheet').close()
    start()
  } else {
    $('reset-warning').textContent = match.players.length === 2
      ? 'Both scores will be cleared. You can choose the number of players again.'
      : 'Your score will be cleared. You can choose the number of players again.'
    showDialog('restart')
  }
}
$('confirm').onclick = () => {
  $('restart').close()
  $('sheet').close()
  setup(match.players.length)
}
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
    setup(match.players.length)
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
