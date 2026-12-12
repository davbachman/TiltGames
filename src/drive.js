import {Drive, STEP} from './road.js'
import {DriveView} from './drive-view.js'
import {mountRace} from './race.js'

const $ = id => document.getElementById(id)
const distance = meters => meters.toLocaleString() + ' m'
let lives

mountRace({
  Run:Drive, View:DriveView, step:STEP,
  startLabel:'Start drive', touchLabel:'Drive by touch', againLabel:'Drive again',
  permissionTip:'Allow motion access to steer with your device.',
  motionTip:'Tilt left or right to steer. Tip forward to accelerate or back to brake.',
  fallbackTip:'Drag on the road to steer, speed up or brake.',
  recordKey:'tiltdrive-best', bestLabel:'Best distance', scoreLabel:'Distance',
  pauseLabel:run => 'Distance · ' + distance(Math.floor(run.distance)),
  format:distance, score:run => Math.floor(run.distance), improved:(score,best) => score > best,
  finished:run => !run.lives, endTitle:'Game over',
  endSound:audio => audio.note(294,.7,.2,.12,65,'triangle'),
  stats(run,audio) {
    const speed = String(run.lives ? Math.round(run.speed) : 0)
    const meters = Math.floor(run.distance).toLocaleString()
    if ($('speed').textContent !== speed) $('speed').textContent = speed
    if ($('meters').textContent !== meters) $('meters').textContent = meters
    if (lives === run.lives) return
    for (const [index,heart] of [...$('lives').children].entries()) {
      heart.classList.toggle('lost', index >= run.lives)
    }
    $('lives').setAttribute('aria-label',run.lives + (run.lives === 1 ? ' life' : ' lives'))
    if (lives > run.lives) audio.note(130,.31,.24,0,40,'sawtooth')
    lives = run.lives
  },
  feedback(run,audio) {
    audio.roll(run.onEdge ? 5 : run.speed*.016)
    return run.protection >= 1.25 ? 'Crash!' : ''
  }
})
