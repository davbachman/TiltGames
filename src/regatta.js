// North is -Z. Each gate spans the bisector of the incoming and outgoing legs.
export const STEP = 1 / 120
export const FULL_TILT = .25
export const MAX_SPEED = 12
export const BONUS = 2
const route = [[0,-10],[0,-38],[24,-62],[56,-62],[80,-38],
               [80,-7],[56,17],[32,41],[0,41],[0,12]]
export const gates = route.map(([x,z], i) => {
  const [ax,az] = route.at(i-1)
  const [bx,bz] = route[(i+1)%route.length]
  const incoming = Math.atan2(x-ax,az-z)
  const outgoing = Math.atan2(bx-x,z-bz)
  const angle = Math.atan2(Math.sin(incoming)+Math.sin(outgoing),Math.cos(incoming)+Math.cos(outgoing))
  return {x,z,dx:Math.cos(angle),dz:Math.sin(angle),half:6}
})

// Island centers and shoreline radii are shared by the scenery and simulation.
export const islands = [
  [-19,-9,9],[20,1,10],[-16,14,7],[18,-27,9],[-18,-42,8],
  [1,-67,9],[24,-84,11],[40,-79,9],[40,-45,9],[65,-42,5],
  [74,-70,10],[96,-37,7],[61,-18,10],[100,-9,10],[83,17,10],
  [42,9,8],[57,44,9],[24,59,8],[-17,47,8],[19,25,7],[39,-20,6]
].map(([x,z,r])=>({x,z,r}))

export const rocks = [
  [-9,3,1.8],[10,-17,1.4],[-11,-29,2.2],[4,-53,2.5],[26,-51,2],
  [56,-74,2.7],[86,-51,2],[71,-29,1.8],[90,3,2.1],[54,8,2],
  [35,26,2.5],[38,49,2],[-9,28,1.6],[9,15,1.4]
].map(([x,z,r])=>({x,z,r}))

export const piers = [
  {x:-11,z:-14,w:9,d:2.4},{x:65,z:-39,w:2.4,d:11},
  {x:89,z:-9,w:9,d:2.4},{x:22,z:32,w:2.4,d:8}
]
export const bridge = {x:40,z:-62,w:4,d:20}
const stars = [[-3,-24],[15,-57],[73,-49],[76,-22],[47,30],[17,44]]
// Each boat follows an oval. Keep its heading tangent to the path, including
// the turns at either end.
const traffic = [[0,-30,6],[77,-47,5],[69,5,9],[0,23,5.5]]

export function crossedGate(gate, from, to) {
  // Sweep the center across the segment. A player who missed can turn back
  // and clear the same gate from the other side.
  const {x,z,dx,dz,half} = gate
  const a = (from.x-x)*dz - (from.z-z)*dx
  const b = (to.x-x)*dz - (to.z-z)*dx
  if (a === 0 || (a < 0 ? b < 0 : b > 0)) return false
  const t = a/(a-b)
  return Math.abs((from.x+(to.x-from.x)*t-x)*dx + (from.z+(to.z-from.z)*t-z)*dz) <= half
}

export class Regatta {
  x = 0
  z = 0
  heading = 0
  bank = 0
  speed = 0
  elapsed = 0
  cleared = 0
  bonuses = 0
  impacts = 0
  cooldown = 0
  returns = 0
  stars = stars.map(([x,z]) => ({x,z,taken:false}))
  traffic = traffic.map(() => ({}))

  constructor() { this.moveTraffic() }

  get gate() { return gates[this.cleared] }
  get finished() { return this.cleared === gates.length }
  get time() { return Math.max(0,this.elapsed - this.bonuses*BONUS) }

  moveTraffic() {
    traffic.forEach(([x,z,width],i) => {
      const a = this.elapsed * .37 + i*2
      const boat = this.traffic[i]
      boat.x = x + width*Math.sin(a)
      boat.z = z + 1.25*Math.cos(a)
      boat.heading = Math.atan2(width*Math.cos(a),1.25*Math.sin(a))
    })
  }

  step(dt, input) {
    if (this.finished) return
    const power = Math.min(1,Math.max(0,(Math.hypot(input.x,input.z)-.025)/(FULL_TILT-.025)))
    if (!power && !this.elapsed) return
    this.elapsed += dt
    this.cooldown = Math.max(0,this.cooldown-dt)
    this.moveTraffic()

    const delta = Math.atan2(input.x,-input.z) - this.heading
    const turn = power ? Math.atan2(Math.sin(delta),Math.cos(delta)) : 0
    // Ease off the throttle for a tight turn. At rest the hull can pivot
    // quickly, even if the bow is against the shore.
    const rate = 4.6 - 3*this.speed/MAX_SPEED
    const yaw = Math.max(-rate,Math.min(rate,turn*6))
    this.heading += yaw*dt
    this.bank += (yaw*this.speed*.009-this.bank)*(1-Math.exp(-7*dt))
    const target = MAX_SPEED*power*Math.max(0,Math.cos(turn*.8))
    this.speed += (target-this.speed)*(1-Math.exp(-(power ? 2.3 : 1.45)*dt))
    if (!power && this.speed < .04) this.speed = 0

    const before = {x:this.x,z:this.z}
    this.x += Math.sin(this.heading)*this.speed*dt
    this.z -= Math.cos(this.heading)*this.speed*dt

    for (const {x,z,r} of islands) this.avoid(x,z,r)
    for (const {x,z,r} of rocks) this.avoid(x,z,r)
    for (const {x,z,w,d} of piers) {
      this.avoid(Math.min(x+w/2,Math.max(x-w/2,this.x)),Math.min(z+d/2,Math.max(z-d/2,this.z)),0)
    }
    for (const {x,z} of this.traffic) this.avoid(x,z,1.2)

    // Bring a lost racer back to the last checkpoint before the map ends.
    if (gates.every(g => (g.x-this.x)**2 + (g.z-this.z)**2 > 40**2)) {
      const last = gates[this.cleared-1]
      this.x = last?.x ?? 0
      this.z = last?.z ?? 0
      this.heading = Math.atan2(this.gate.x-this.x,this.z-this.gate.z)
      this.speed = this.bank = 0
      this.returns++
      return
    }
    if (crossedGate(this.gate,before,this)) this.cleared++
    for (const star of this.stars) {
      if (!star.taken && Math.hypot(this.x-star.x,this.z-star.z)<2) {
        this.bonuses++
        star.taken = true
      }
    }
  }

  avoid(x,z,r) {
    const dx = this.x-x, dz = this.z-z
    const min = r+1.25
    const distance = Math.hypot(dx,dz)
    if (distance >= min) return
    this.x = x + (distance ? dx/distance : 1)*min
    this.z = z + (distance ? dz/distance : 0)*min
    if (this.speed > 3 && !this.cooldown) {
      this.impacts++
      this.cooldown = .8
    }
    this.speed *= .45
  }
}
