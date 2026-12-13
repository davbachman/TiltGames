import test from 'node:test'
import assert from 'node:assert/strict'
import {Tank,STEP,puzzles,radius,RAIL} from '../src/tank.js'
import {gravity} from '../src/controls.js'

const level={x:0,z:0}
function advance(run,seconds,tilt=level) {
  for (let i=0;i<seconds/STEP;i++) run.step(STEP,tilt)
}

test('air rises toward the raised edge and water drag gradually stops it', () => {
  const run=new Tank(puzzles[0]), b=run.bubbles[0]
  advance(run,1,{x:.01,z:-.01})
  assert.deepEqual([b.x,b.z],[2,13.8])
  advance(run,.25,gravity(12,-12))
  const {x,z,vx}=b
  assert.ok(x>2 && z<13.8 && vx>0)
  advance(run,.1)
  assert.ok(b.x>x && b.vx<vx)
  advance(run,3)
  assert.ok(Math.hypot(b.vx,b.vz)<.001)
})

test('the film flattens against a rail but the core cannot pass through it', () => {
  const run=new Tank(puzzles[0]), b=run.bubbles[0]
  advance(run,3,{x:0,z:.3})
  assert.ok(b.z>=11+RAIL+.73*radius(b.air)-1e-8)
  assert.ok(b.squeezeZ>.2)
  advance(run,.35,{x:0,z:-.3})
  assert.ok(b.z>12.5 && b.squeezeZ<.05)
})

test('a bubble can squeeze through a gap smaller than its resting diameter', () => {
  const run=new Tank(puzzles[2]), b=run.bubbles[0]
  Object.assign(b,{x:6,z:10,air:4})
  const width=7.12-4.88-2*RAIL
  assert.ok(2*radius(b.air)>width)
  let squeeze=0
  for (let i=0;i<120;i++) {
    run.step(STEP,{x:0,z:.3})
    squeeze=Math.max(squeeze,b.squeezeX)
  }
  assert.ok(squeeze>.15 && b.z<7)
})

test('a small bubble cannot clear a ring that needs more air', () => {
  const run=new Tank(puzzles[1])
  Object.assign(run.bubbles[0],{x:10,z:2})
  advance(run,1)
  assert.equal(run.state,'playing')
  assert.equal(run.air,2)
})

test('the grate conserves air and the divider keeps bubbles apart until they clear it', () => {
  const run=new Tank(puzzles[3])
  advance(run,1.1,{x:0,z:.3})
  assert.deepEqual(run.bubbles.map(b=>b.air),[2,2])
  assert.equal(run.air,2)
  assert.ok(run.bubbles.every(b=>b.z<8 && b.z>5))
  advance(run,1,{x:0,z:.3})
  advance(run,1,{x:.3,z:0})
  assert.deepEqual(run.bubbles.map(b=>b.air),[4])
  assert.deepEqual(run.events,['split','merge'])
})

test('only a single uncollected bubble waits at the vent', () => {
  const run=new Tank(puzzles[5])
  advance(run,8)
  assert.equal(run.pockets.length,1)
  Object.assign(run.bubbles[0],{x:10,z:14})
  advance(run,.5)
  assert.equal(run.air,3)
  assert.equal(run.pockets.length,0)
  advance(run,3)
  assert.equal(run.air,4)
  assert.equal(run.pockets.length,0)
})

test('the whirlpool traps a bubble and the level can start fresh', () => {
  const run=new Tank(puzzles[6])
  Object.assign(run.bubbles[0],{x:5.4,z:10.3})
  advance(run,1)
  assert.equal(run.state,'lost')
  const elapsed=run.elapsed
  advance(run,.5,{x:.3,z:0})
  assert.equal(run.elapsed,elapsed)
  assert.equal(new Tank(run.puzzle).state,'playing')
})

test('mint gate blocks a full bubble, opens on contact and resets on restart', () => {
  const run=new Tank(puzzles[8])
  const b=run.bubbles[0]
  Object.assign(b,{x:6,z:6,air:4})
  advance(run,1,gravity(20,0))
  assert.ok(run.locked && b.z>4.5)
  Object.assign(b,{x:1.8,z:6.4,vx:0,vz:0})
  advance(run,.1)
  assert.equal(run.locked,false)
  Object.assign(b,{x:6,z:6,vx:0,vz:0})
  advance(run,.8,gravity(20,0))
  assert.ok(b.z<4.5)
  assert.deepEqual(run.events,['unlock'])
  assert.equal(new Tank(run.puzzle).locked,true)
})

test('twin switches require simultaneous contact and stay open after release', () => {
  const run=new Tank(puzzles[11])
  advance(run,1.7,gravity(20,0))
  assert.deepEqual(run.pads.map(p=>p.lit),[false,true])
  assert.ok(run.locked)
  const [left,right]=run.bubbles
  Object.assign(left,{x:1.8,z:5.8})
  Object.assign(right,{x:10,z:6})
  advance(run,.1)
  assert.deepEqual(run.pads.map(p=>p.lit),[true,false])
  assert.ok(run.locked)
  advance(run,1,gravity(0,20))
  assert.ok(!run.locked)
  advance(run,1,gravity(-20,0))
  assert.ok(!run.locked)
  assert.deepEqual(run.events,['split','unlock'])
})

// Replay real directional inputs rather than placing the bubble at waypoints.
// Each letter names the raised edge, followed by the hold duration in seconds.
// W means wait at neutral. Untimed moves hold long enough to reach a wall.
const solutions=[
  'R U L U R',
  'U R D U1.07 L U L R D.48 R U',
  'U.54 L D U.5 R.62 U L',
  'U L D',
  'R U L U R D R U L',
  'U.55 R D W2.3 U.5 L.65 U4 R D.67 R U',
  'U.3 L D U.3 R U L U',
  'U.4 R D U.45 L.65 U L U R U L',
  'U D R.57 U.76 R D U L.55 U R',
  'R U L U R U L',
  'U L.6 U L D U',
  'U L R.35 U L.34 U R',
  'D R D U W1.9 D.9 L.78 D L',
  'U R U L U D.6 R U W1.9 D.55 L.31 D3 R D',
  'D.5 R U D.5 L.65 D R D L D',
  'R L.6 U R L.32 U R.3 U R U L'
]
const raised={R:gravity(0,-20),L:gravity(0,20),U:gravity(20,0),D:gravity(-20,0),W:level}
puzzles.forEach((puzzle,i)=>test('solvable by tilt · '+puzzle.name,()=>{
  const run=new Tank(puzzle)
  for (const move of solutions[i].split(' ')) {
    advance(run,Number(move.slice(1)) || 1.9,raised[move[0]])
  }
  assert.equal(run.state,'won')
  assert.equal(run.air,puzzle.goal[2])
  if (puzzle.grate) assert.ok(run.events.includes('split'))
  if (puzzle.lock) assert.ok(run.events.includes('unlock'))
}))
