export const LANE = 3.5
export const HALF_ROAD = 2 * LANE
export const MAX_SPEED = 220
export const MIN_SPEED = 45
export const STEP = 1 / 120
export const lanes = [-1.5, -.5, .5, 1.5].map(i => i * LANE)
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))

// Smooth, shallow bends keep the whole roadway in view on narrow screens.
export function center(s) {
  return 1.25 * Math.sin(s / 24) - .65 * Math.sin(s / 12)
}

function axis(value, limit) {
  return Math.sign(value) * clamp((Math.abs(value) - .026) / (limit - .026), 0, 1)
}

export class Drive {
  distance = 0
  scroll = 0
  x = 0
  yaw = 0
  speed = 96
  lives = 3
  protection = 0
  traffic = [
    {lane:0, z:-3.2, color:0},
    {lane:2, z:-19, color:1},
    {lane:1, z:-35, color:2}
  ]
  next = 54

  constructor(random = Math.random) {
    this.random = random
    for (const car of this.traffic) car.x = center(-car.z) + lanes[car.lane]
  }

  addTraffic() {
    const difficulty = Math.min(1, this.distance / 1800)
    const roll = this.random()
    const count = roll < .18 * difficulty ? 3 : roll < .26 + .55 * difficulty ? 2 : 1
    const open = [0,1,2,3]
    for (let i=0; i<count; i++) {
      const [lane] = open.splice(Math.floor(this.random() * open.length), 1)
      this.traffic.push({lane, z:-this.next, color:Math.floor(this.random() * 5)})
    }
    this.next += 21 - 5 * difficulty + this.random() * 6 + (count === 3 ? 9 : 0)
  }

  step(dt, tilt) {
    if (!this.lives) return
    const steer = axis(tilt.x, .186)
    const power = axis(-tilt.z, .28)
    this.speed = clamp(this.speed + power * (power < 0 ? 76 : 48) * dt, MIN_SPEED, MAX_SPEED)
    // Scale forward travel to give the player time to react on a short screen.
    const meters = this.speed / 3.6 * dt
    this.distance += meters
    this.scroll += meters * .39
    const middle = center(this.scroll)
    const limit = HALF_ROAD - 1
    const nextX = this.x + steer * 11 * dt
    this.x = clamp(nextX, middle - limit, middle + limit)
    this.onEdge = this.x !== nextX
    if (this.onEdge) this.speed = Math.max(MIN_SPEED, this.speed - 96 * dt)
    this.yaw += ((this.onEdge ? 0 : -steer * .26) - this.yaw) * (1 - Math.exp(-dt * 16))
    this.protection = Math.max(0, this.protection - dt)

    // Groups travel at the same pace to preserve a gap between rows.
    const closing = (this.speed - 24) / 3.6 * dt * .39
    this.next -= closing
    if (this.next < 62) this.addTraffic()
    for (const car of this.traffic) {
      car.z += closing
      car.x = center(this.scroll - car.z) + lanes[car.lane]
      if (this.protection || car.hit || Math.abs(car.z) >= 3.9 || Math.abs(car.x-this.x) >= 1.8) continue
      car.hit = true
      this.lives--
      this.speed = Math.max(MIN_SPEED, this.speed * .65)
      this.protection = 2
    }
    while (this.traffic[0]?.z > 22) this.traffic.shift()
  }
}
