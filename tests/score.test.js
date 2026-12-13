import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, Match } from '../src/scoring.js'

function bowl(rolls) {
  const game = new Game()
  for (const n of rolls) game.roll(n)
  return game
}

test('perfect game needs two bonus balls in frame ten', () => {
  const game = bowl(Array(11).fill(10))
  assert.equal(game.frame, 10)
  assert.equal(game.ball, 3)
  assert.equal(game.score, 270)
  game.roll(10)
  assert.equal(game.score, 300)
  assert.ok(game.finished)
  assert.throws(() => game.roll(0))
})
test('ten spares and one bonus', () => {
  const game = bowl(Array(21).fill(5))
  assert.equal(game.score, 150)
  assert.deepEqual(game.sheet[9].marks, [5,'/',5])
  assert.ok(game.finished)
})
test('standard mixed game and cumulative bonuses', () => {
  const game = bowl([10,7,3,9,0,10,0,8,8,2,0,6,10,10,10,8,1])
  assert.deepEqual(game.sheet.map(f => f.total), [20,39,48,66,74,84,90,120,148,167])
  assert.ok(game.finished)
})
test('pending bonuses leave totals blank', () => {
  const game = bowl([10,10])
  assert.equal(game.score, 0)
  assert.equal(game.sheet[0].total, null)
  game.roll(3)
  assert.equal(game.score, 23)
  assert.equal(game.sheet[1].total, null)
  game.roll(7)
  assert.equal(game.score, 43)
  assert.equal(game.sheet[2].total, null)
})
test('an open tenth ends the game, including zero pinfall', () => {
  const game = bowl(Array(20).fill(0))
  assert.ok(game.finished)
  assert.equal(game.score, 0)
  assert.deepEqual(game.sheet[9].marks, ['–','–'])
})
test('tenth frame reracks and notation', () => {
  for (const [rolls,marks,reset] of [
    [[10,0,10],['X','–','/'],[true,false,true]],
    [[10,10,9],['X','X',9],[true,true,true]],
    [[0,10,10],['–','/','X'],[false,true,true]],
    [[10,4,6],['X',4,'/'],[true,false,true]],
  ]) {
    const game = bowl(Array(18).fill(0))
    assert.deepEqual(rolls.map(n=>game.roll(n).reset),reset)
    assert.deepEqual(game.sheet[9].marks,marks)
    assert.ok(game.finished)
  }
  const game = bowl([...Array(18).fill(0),10,7])
  assert.throws(() => game.roll(4))
})

test('solo bowling keeps the same player through every frame', () => {
  const match = new Match()
  assert.throws(() => new Match(3))
  for (let i=0; i<12; i++) {
    assert.equal(match.roll(10).handoff,false)
    assert.equal(match.active,0)
  }
  assert.equal(match.current.score,300)
  assert.equal(match.finished,true)
})

test('two players alternate complete frames and keep separate bonuses', () => {
  const match = new Match(2)
  const [first,second] = match.players
  assert.equal(match.roll(10).handoff,true)
  assert.equal(match.current,second)
  assert.equal(match.roll(7).handoff,false)
  assert.throws(() => match.roll(4))
  assert.equal(match.current,second)
  assert.equal(match.roll(3).handoff,true)
  assert.equal(match.current,first)
  assert.equal(first.sheet[0].total,null)
  assert.equal(match.roll(4).reset,false)
  assert.equal(match.current,first)
  assert.equal(match.roll(5).handoff,true)
  assert.equal(first.sheet[0].total,19)
  assert.equal(first.score,28)
  assert.equal(second.sheet[0].total,null)
  match.roll(6)
  assert.equal(second.score,16)
  assert.equal(match.current.ball,2)
  assert.equal(match.finished,false)
})

test('tenth-frame bonus deliveries stay with their owner before the final handoff', () => {
  const match = new Match(2)
  for (let i=0; i<9; i++) {
    assert.equal(match.current.frame,i+1)
    match.roll(10)
    match.roll(5)
    match.roll(5)
  }
  assert.equal(match.current.frame,10)
  for (const handoff of [false,false,true]) assert.equal(match.roll(10).handoff,handoff)
  assert.equal(match.active,1)
  assert.equal(match.players[0].score,300)
  assert.equal(match.finished,false)
  assert.equal(match.winner,null)
  for (const pins of [5,5,5]) assert.equal(match.roll(pins).handoff,false)
  assert.equal(match.players[1].score,150)
  assert.equal(match.finished,true)
  assert.equal(match.winner,0)
  assert.throws(() => match.roll(0))
})

test('an open final frame can give player two the win or a tie', () => {
  for (const last of [0,1]) {
    const match = new Match(2)
    for (let i=0; i<39; i++) match.roll(0)
    assert.equal(match.active,1)
    assert.equal(match.finished,false)
    assert.equal(match.roll(last).handoff,false)
    assert.equal(match.finished,true)
    assert.equal(match.winner,last ? 1 : null)
  }
})
