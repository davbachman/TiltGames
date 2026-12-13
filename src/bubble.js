import {Audio} from './audio.js'
import {Controls} from './controls.js'
import {requireTilt} from './tilt.js'
import {Tank,STEP,puzzles} from './tank.js'
import {BubbleView} from './bubble-view.js'

const $ = id => document.getElementById(id)
const canvas = document.querySelector('canvas')
const controls = new Controls()
const audio = new Audio()
audio.bindButton($('audio'))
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
let view,run,phase
let lastTime,accumulator,until=0,shownAir
let ambient = 0, lastDraw = 0, nextPop = 0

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
  $('browse').hidden = true
  if (!controls.sensor) return
  label.textContent = phase==='paused' ? 'Resume' : 'Start puzzle'
  $('start').onclick = start
  $('tip').textContent = 'Lift an edge to float toward it. Hold steady when you start to set neutral.'
}

function load(i) {
  index=i
  run=new Tank(puzzles[i])
  nextPop=0
  phase='ready'
  $('number').textContent='Puzzle ' + number(i) + ' / ' + number(puzzles.length-1)
  $('title').textContent=run.puzzle.name
  $('hint').textContent=run.puzzle.hint
  $('notice').hidden=true
  shownAir=null
  stats()
  ready()
  view.dirty=true
  remember()
}

function start() {
  if (phase==='playing' || !controls.calibrate()) return
  audio.unlock()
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
  audio.stop()
  $('notice').hidden=$('pause').hidden=true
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
  $('browse').hidden=false
  $('restart').hidden=true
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
  start()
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
    run.step(STEP,controls)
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
  // Surface tension makes the bubble ripple when it hits the glass.
  let speed=0
  for (const b of run.bubbles) {
    speed=Math.max(speed,Math.hypot(b.vx,b.vz))
    if (b.ripple>.3 && run.elapsed>=nextPop && !run.events.length) {
      const pitch=450/Math.sqrt(b.air)
      audio.note(pitch,.145,.10*b.ripple,0,pitch*2.4)
      nextPop=run.elapsed+.32
    }
  }
  if (run.events.length) nextPop=run.elapsed+.45
  audio.surface(160+speed*53,Math.min(.085,.01*speed))
  run.events.length=0
  if (run.elapsed>until) $('notice').hidden=true
  if (run.state!=='playing') finish()
}

function frame(time) {
  const dt=Math.max(0,Math.min(.1,(time-lastTime)/1000 || 0))
  lastTime=time
  $('tilt').hidden=!controls.sensor
  if (controls.sensor) {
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
$('browse').onclick=$('puzzles').onclick=choose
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
  requireTilt(controls,$('tip'),()=>{
    controls.calibrate()
    ready()
  })
  requestAnimationFrame(frame)
} catch (error) {
  console.error(error)
  $('puzzles').disabled=true
  $('setup').hidden=true
  $('hint').textContent='Use a tilt-enabled phone or tablet with WebGL 2 to play.'
}
