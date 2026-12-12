import {mountRace} from './race.js'
import {Regatta, STEP, FULL_TILT, BONUS, gates} from './regatta.js'
import {BoatView} from './boat-view.js'

const $ = id => document.getElementById(id)
function display(id,value) {
  const node = $(id)
  if (node.textContent !== value) node.textContent = value
}

function clock(seconds) {
  const t = Math.floor(seconds*100)
  return Math.floor(t/6000) + ':' + String(Math.floor(t/100)%60).padStart(2,'0') + '.' + String(t%100).padStart(2,'0')
}

let cleared, returns, impacts, bonuses, message, until
function announce(run,text) {
  message = text
  until = run.elapsed + .85
}

mountRace({
  Run:Regatta, View:BoatView, step:STEP, fullTilt:FULL_TILT,
  startLabel:'Start race', touchLabel:'Steer by touch', againLabel:'Race again',
  permissionTip:'Allow motion access to steer through the gates.',
  motionTip:'Tilt toward the next gate. Lean farther to speed up. Level out to coast.',
  fallbackTip:'Drag in any direction to steer. Release to coast.',
  recordKey:'tiltboat-palm-bay-best', bestLabel:'Best time', scoreLabel:'Time',
  pauseLabel:run => `${run.cleared} of ${gates.length} gates · ${clock(run.time)}`,
  format:clock, score:run => run.time, improved:(score,best) => score < best,
  finished:run => run.finished, endTitle:'Finish!',
  endSound:audio => audio.celebrate(),
  stats(run,audio) {
    display('time',clock(run.time))
    display('speed',run.finished ? '0' : String(Math.round(run.speed*3.6)))
    if (!run.elapsed) {
      returns = impacts = bonuses = until = 0
      cleared = 0
    }
    display('gates',run.cleared + '/' + gates.length)
    if (run.returns > returns) {
      announce(run,'Back on course')
      returns = run.returns
    }
    if (run.impacts > impacts) {
      audio.note(162,.25,.13,0,52,'triangle')
      announce(run,'Bump!')
      impacts = run.impacts
    }
    if (run.bonuses > bonuses) {
      audio.note(740,.25,.08,0,1480)
      announce(run,'★ −' + BONUS + ' s')
      bonuses = run.bonuses
    }
    if (run.cleared > cleared && !run.finished) {
      audio.note(659)
      audio.note(988,.22,.08,.095)
      announce(run,run.cleared === gates.length-1 ? 'Final gate!' : 'Gate ' + run.cleared + ' clear')
      cleared = run.cleared
    }
  },
  feedback(run,audio) {
    audio.roll(run.speed*.25)
    return run.elapsed < until ? message : ''
  }
})
