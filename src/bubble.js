import {Audio} from './audio.js'
import {Controls} from './controls.js'
import {Tank,STEP,puzzles} from './tank.js'
import {BubbleView} from './bubble-view.js'

const $ = id => document.getElementById(id)
const canvas = document.querySelector('canvas')
const controls = new Controls(canvas,{radial:true})
const audio = new Audio()
audio.bindButton($('audio'))
const touch = navigator.maxTouchPoints>0
const label = $('start').querySelector('span')
const picker = document.querySelector('dialog')
const storage = 'tiltbubble-progress'
const solved = new Set()
let index = 0
try {
  const saved = JSON.parse(localStorage.getItem(storage))
  if (saved) {
    for (const id of saved.solved) if (Number.isInteger(id) && puzzles[id]) solved.add(id)
    if (Number.isInteger(saved.index) && puzzles[saved.index]) index = saved.index
  }
} catch {}
const number = n => String(n+1).padStart(2,'0')
let view,run,phase,waiting=false,mode=touch ? 'choose':'manual'
let lastTime,accumulator,until=0,shownAir
let ambient = 0, lastDraw = 0

function remember() {
  try { localStorage.setItem(storage,JSON.stringify({index,solved:[...solved]})) } catch {}
}

function stats() {
  if (shownAir === run.air) return
  shownAir = run.air
  const count = run.puzzle.goal[2]
  $('volume').textContent = 'Air ' + run.air + '/' + count
  $('pips').replaceChildren()
  for (let i=0;i<count;i++) {
    const pip=document.createElement('i')
    if (i<run.air) pip.className='full'
    $('pips').append(pip)
  }
}

function ready() {
  $('setup').hidden = false
  $('pause').hidden = true
  $('restart').hidden = phase!=='paused'
  $('alternate').hidden = !touch
  $('start').disabled = false
  label.textContent = phase==='paused' ? 'Resume' : 'Start puzzle'
  $('start').onclick = start
  $('alternate').textContent = 'Use touch'
  $('alternate').onclick = () => { mode='manual'; start() }
  if (mode==='choose') {
    label.textContent = 'Enable tilt'
    $('start').onclick = enable
    $('tip').textContent = 'Bubbles rise toward the edge you lift.'
  } else if (mode==='tilt') {
    $('tip').textContent = 'Lift an edge to float toward it. Hold steady when you start to set neutral.'
  } else {
    $('alternate').onclick = enable
    $('alternate').textContent = 'Enable tilt'
    $('tip').textContent = touch ? 'Drag in the direction you want to float.' : 'Use the arrow keys or drag on the water to move.'
  }
}

function load(i) {
  index=i
  run=new Tank(puzzles[i])
  phase='ready'
  $('number').textContent='Puzzle ' + number(i) + ' / ' + number(puzzles.length-1)
  $('title').textContent=run.puzzle.name
  $('hint').textContent=run.puzzle.hint
  $('notice').hidden=$('neutral').hidden=true
  shownAir=null
  stats()
  ready()
  view.dirty=true
  remember()
}

function motionReady() {
  mode='tilt'
  waiting=false
  controls.zero=controls.sensor
  ready()
}

// Keep the Safari permission request in the tap, before audio or calibration.
// The first valid reading enables a separate start tap, even on slow sensors.
async function enable() {
  waiting=false
  const retry=Boolean(controls.motionProblem)
  if (retry) controls.disableMotion()
  const request=controls.enableMotion({driving:true,retry})
  $('start').disabled=$('alternate').disabled=$('restart').disabled=$('puzzles').disabled=true
  label.textContent='Checking tilt'
  $('tip').textContent='Waiting for motion readings…'
  await request
  controls.releasePointer=''
  $('start').disabled=$('alternate').disabled=$('restart').disabled=$('puzzles').disabled=false
  if (controls.usingMotion) return motionReady()
  mode='choose'
  ready()
  waiting=controls.motionProblem==='waiting'
  label.textContent='Retry tilt'
  $('tip').textContent={
    waiting:'No readings yet. Tilt your device or use touch.',
    unavailable:'Motion controls are unavailable in this browser.',
    denied:'Motion access was denied. Allow it in your browser or use touch.',
    error:'Motion access failed. Retry or use touch.'
  }[controls.motionProblem]
}

async function start() {
  if (phase==='loading' || phase==='playing') return
  waiting=false
  phase='loading'
  const prepare=controls.startDrive({touchOnly:mode!=='tilt'})
  audio.unlock()
  await prepare
  phase='playing'
  $('title').textContent=run.puzzle.name
  $('setup').hidden=true
  $('pause').hidden=$('restart').hidden=false
  $('notice').hidden=true
  lastTime=performance.now()
  accumulator=0
  if (document.hidden) return pause()
  audio.note(440,.23,.075,0,880)
}

function stop() {
  controls.clear()
  controls.active=false
  $('notice').hidden=$('neutral').hidden=$('pause').hidden=true
  $('setup').hidden=false
}

function pause() {
  if (phase!=='playing') return
  stop()
  phase='paused'
  $('title').textContent='Paused'
  ready()
}

function finish() {
  stop()
  phase=run.state
  $('alternate').hidden=false
  $('restart').hidden=true
  $('alternate').textContent='Puzzles'
  $('alternate').onclick=choose
  if (phase==='lost') {
    $('title').textContent='Swept away'
    $('hint').textContent='The whirlpool caught your bubble. Stay clear of its red center.'
    $('tip').textContent='Use a steady tilt to resist the pull.'
    label.textContent='Try again'
    $('start').onclick=restart
    audio.note(320,.48,.14,0,90)
    return
  }
  solved.add(index)
  remember()
  audio.celebrate()
  const all=solved.size===puzzles.length
  const next=puzzles.findIndex((_,i)=>!solved.has(i) && i>index)
  const target=next<0 ? puzzles.findIndex((_,i)=>!solved.has(i)) : next
  $('title').textContent=all ? 'All clear!' : 'Puzzle solved!'
  $('hint').textContent=run.puzzle.name+' complete. '+solved.size+' of '+puzzles.length+' puzzles solved.'
  $('tip').textContent=all ? 'Choose a favorite to play again.' : 'Up next · '+puzzles[target].name
  label.textContent=all ? 'Play again':'Next puzzle'
  $('start').onclick=all ? restart : () => load(target)
}

function restart() {
  load(index)
  if (mode!=='choose') start()
}

function showSet(set) {
  const buttons=$('sets').children
  for (let i=0;i<buttons.length;i++) buttons[i].setAttribute('aria-pressed',i===set)
  for (const [i,button] of Array.from($('levels').children).entries()) {
    button.hidden=Math.floor(i/8)!==set
  }
}

for (const [i,button] of Array.from($('sets').children).entries()) {
  button.onclick=()=>showSet(i)
}

function choose() {
  pause()
  $('progress').textContent=solved.size+' of '+puzzles.length+' solved'
  $('levels').replaceChildren()
  puzzles.forEach((p,i)=>{
    const button=document.createElement('button')
    const num=document.createElement('strong')
    num.textContent=number(i)
    button.append(num,p.name)
    if (i===index) button.setAttribute('aria-current','true')
    if (solved.has(i)) {
      button.className='solved'
      button.setAttribute('aria-label',number(i)+' '+p.name+' solved')
    }
    button.onclick=()=>{ picker.close(); load(i) }
    $('levels').append(button)
  })
  showSet(Math.floor(index/8))
  picker.showModal()
}

function hint() {
  if (run.locked) {
    if (run.bubbles.length>1) return 'Rest one piece on each mint diamond at the same time.'
    return run.puzzle.hint
  }
  if (run.bubbles.length>1) {
    if (run.lock) return 'Gate open! Guide both halves through, then bring them together.'
    return run.puzzle.hint
  }
  if (run.air<run.puzzle.goal[2]) return run.lock ? 'Gate open! Collect the remaining air.' : run.puzzle.hint
  if (run.puzzle.grate) {
    const gap=run.puzzle.grate[1]
    if ((run.bubbles[0].z-gap)*(run.puzzle.goal[1]-gap)<0) return run.puzzle.hint
  }
  return 'You have enough air. Float to the gold ring.'
}

function play(dt) {
  accumulator+=dt
  while (accumulator>=STEP && run.state==='playing') {
    controls.update(STEP)
    // The sensor measures downhill. Pointer and key input specify the
    // intended direction of travel, so emulate lifting that edge instead.
    const sensor=controls.usingMotion && !controls.stick && !controls.keys.size
    run.step(STEP,sensor ? controls : {x:-controls.x,z:-controls.z})
    accumulator-=STEP
  }
  stats()
  for (const event of run.events) {
    if (event==='unlock') {
      audio.note(660,.17,.08)
      audio.note(990,.24,.08,.09)
    } else if (event==='split') {
      audio.note(840,.21,.085,0,330)
      audio.note(620,.16,.05,.06,270)
    } else {
      audio.note(340,.14,.09,0,880)
      audio.note(580,.16,.065,.085,1230)
    }
    $('notice').style.top=run.bubbles[0].z<6 ? '84%':'15%'
    $('notice').textContent={split:'Split!',merge:'Merged!',vent:'Air released',unlock:'Gate open!'}[event]
    $('hint').textContent=hint()
    until=run.elapsed+.7
    $('notice').hidden=false
  }
  run.events.length=0
  if (run.elapsed>until) $('notice').hidden=true
  const origin=controls.stick || controls.trackpad
  $('neutral').hidden=!origin
  if (origin) {
    $('neutral').style.left=origin.left+'px'
    $('neutral').style.top=origin.top+'px'
  }
  if (run.state!=='playing') finish()
}

function frame(time) {
  const dt=Math.max(0,Math.min(.1,(time-lastTime)/1000 || 0))
  lastTime=time
  if (waiting && controls.usingMotion) motionReady()
  $('tilt').hidden=!controls.usingMotion
  if (controls.usingMotion && controls.zero) {
    const dx=controls.zero.x-controls.sensor.x, dz=controls.zero.z-controls.sensor.z
    const scale=10/Math.max(.24,Math.hypot(dx,dz))
    $('tilt').firstElementChild.style.transform=`translate(${dx*scale}px,${dz*scale}px)`
  }
  const playing=phase==='playing'
  if (playing) play(dt)
  if (phase!=='paused' && !picker.open) ambient+=dt
  if (view.dirty || playing || (phase!=='paused' && !picker.open && time-lastDraw>=65)) {
    lastDraw=time
    view.draw(run,controls,ambient)
  }
  requestAnimationFrame(frame)
}

$('pause').onclick=pause
$('restart').onclick=restart
$('puzzles').onclick=choose
$('close').onclick=()=>picker.close()
picker.onclick=e=>{if(e.target===picker) picker.close()}
window.addEventListener('blur',pause)
screen.orientation?.addEventListener('change',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()})
window.addEventListener('keydown',e=>{
  if (e.key!=='Escape' || e.repeat || picker.open) return
  if (phase==='paused') $('start').click()
  else pause()
})

try {
  view=new BubbleView(canvas)
  load(index)
  view.draw(run,controls,0)
  requestAnimationFrame(frame)
} catch (error) {
  console.error(error)
  $('puzzles').disabled=true
  $('setup').hidden=true
  $('hint').textContent='Unable to load. Use a browser with WebGL 2 enabled.'
}
