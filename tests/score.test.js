import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/scoring.js'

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
