// Each frame stores physical pinfall per delivery. Bonuses are computed only
// once all the deliveries they depend on have actually been bowled.
function strikeOrSpare(rolls, i) {
  const roll = rolls[i]
  if (i === 0 || (i === 1 && rolls[0] === 10) ||
      (i === 2 && (rolls[0] !== 10 || rolls[1] === 10))) {
    return roll === 10 ? 'X' : null
  }
  return roll + rolls[i - 1] === 10 ? '/' : null
}

export class Game {
  frames = Array.from({length: 10}, () => [])
  index = 0
  get finished() { return this.index === 10 }
  get frame() { return Math.min(10, this.index + 1) }
  get ball() { return this.finished ? this.frames[9].length : this.frames[this.index].length + 1 }

  roll(count) {
    if (this.finished) throw new Error('Game over')
    const rolls = this.frames[this.index]
    const fresh = !rolls.length || rolls.at(-1) === 10 ||
      (rolls.length === 2 && rolls[0] !== 10)
    const available = fresh ? 10 : 10 - rolls.at(-1)
    if (!Number.isInteger(count) || count < 0 || count > available) throw new Error('Invalid pinfall')
    rolls.push(count)
    const mark = strikeOrSpare(rolls, rolls.length - 1)
    const complete = this.index < 9
      ? mark === 'X' || rolls.length === 2
      : rolls.length === 3 || (rolls.length === 2 && rolls[0] + rolls[1] < 10)
    if (complete) this.index++
    return {mark, reset: complete || Boolean(mark)}
  }

  get sheet() {
    const all = this.frames.flat()
    let offset = 0, score = 0
    return this.frames.map((rolls, i) => {
      const marks = rolls.map((n, j) => strikeOrSpare(rolls, j) ?? (n || '–'))
      const needed = marks[0] === 'X' || marks[1] === '/' ? 3 : 2
      const deliveries = all.slice(offset, offset + needed)
      offset += rolls.length
      const done = deliveries.length === needed
      if (done) score += deliveries.reduce((a, b) => a + b, 0)
      if (i !== 9 && marks[0] === 'X') marks.unshift('')
      return {marks, total: done ? score : null}
    })
  }

  get score() { return this.sheet.findLast(f => f.total !== null)?.total ?? 0 }
}
