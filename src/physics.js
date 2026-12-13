import RAPIER from '@dimforge/rapier3d-compat'

export const initPhysics = () => RAPIER.init()
export const DT = 1 / 120
export const HALF = 0.75
export const END = 3.575
export const START = END - 0.43
export const PIECE_SCALE = 0.8
export const RADIUS = 0.171 * PIECE_SCALE
const PIN_BOUNCE = 0.18
export const GUTTER = HALF + 0.16
export const FULL_RACK = Array.from({length: 10}, (_, i) => i + 1)
// Pin spacing and the distance from the back of the deck stay fixed.
const PIN_SPOTS = FULL_RACK.map(id => {
  const row = Math.floor((Math.sqrt(8 * id - 7) - 1) / 2)
  return {x: (id - 1 - row * (row + 1) / 2 - row / 2) * 0.367, fromEnd: 1.335 - row * 0.318}
})
const dead = n => Math.sign(n) * Math.max(0, Math.abs(n) - 0.018)
const C = RAPIER.ColliderDesc
const B = RAPIER.RigidBodyDesc

export class Lane {
  constructor() {
    this.world = new RAPIER.World({x: 0, y: -9.81, z: 0})
    this.world.timestep = DT
    this.world.numSolverIterations = 7
    this.world.maxCcdSubsteps = 3
    this.events = new RAPIER.EventQueue(true)
    this.deck = this.world.createCollider(C.cuboid(HALF, 0.08, END).setTranslation(0, -0.08, 0)
      .setFriction(0.32).setRestitution(0.12))
    this.rack(FULL_RACK)
  }

  free() {
    this.events.free()
    this.world.free()
  }

  rack(ids) {
    if (this.ball) this.world.removeRigidBody(this.ball)
    for (const pin of this.pins ?? []) this.world.removeRigidBody(pin.body)
    this.pins = ids.map(id => {
      const {x, fromEnd} = PIN_SPOTS[id - 1]
      const z = fromEnd - END
      const body = this.world.createRigidBody(B.dynamic().setTranslation(x, 0.001, z)
        .setAngularDamping(0.36).setLinearDamping(0.16).setCcdEnabled(true))
      // The flat foot stabilizes the pin. The weighted belly, neck and crown
      // transfer off-center impulses to other pins at different heights.
      const part = (shape, y, mass) => this.world.createCollider(shape.setTranslation(0, y, 0)
        .setMass(mass).setFriction(0.38).setRestitution(PIN_BOUNCE)
        .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
        .setContactForceEventThreshold(.4 / DT), body)
      part(C.cylinder(0.036, 0.055 * PIECE_SCALE), 0.036, 0.26)
      part(C.ball(0.111 * PIECE_SCALE), 0.158, 0.91)
      part(C.capsule(0.084, 0.05 * PIECE_SCALE), 0.321, 0.16)
      part(C.ball(0.072 * PIECE_SCALE), 0.456, 0.2)
      return {id, body}
    })
    this.ball = this.world.createRigidBody(B.dynamic().setTranslation(0, RADIUS, START)
      .setCcdEnabled(true).setCanSleep(false))
    this.ballShape = this.world.createCollider(C.ball(RADIUS).setMass(6.8)
      .setFriction(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
      .setRestitution(0.25), this.ball)
    this.elapsed = 0
    this.settling = 0
    this.gutter = 0
    this.gutterTime = 0
    this.impact = false
    this.finished = false
    this.started = false
    this.hits = new Set()
    this.contacts = []
    this.speed = 0
    this.lastSpeed = 0
  }

  // Only pin colliders request events. Distinguish the object that hit
  // the pin, and ignore the small forces from pins resting on the deck.
  recordContact = event => {
    const a = event.collider1(), b = event.collider2()
    const deck = a === this.deck.handle || b === this.deck.handle
    const ball = a === this.ballShape.handle || b === this.ballShape.handle
    const impulse = event.totalForceMagnitude() * DT
    if (deck && impulse < .6) return
    const pin = this.world.getCollider(a === this.deck.handle || a === this.ballShape.handle ? b : a)
    this.contacts.push({
      kind: deck ? 'deck' : ball ? 'ball' : 'pin',
      impulse, x:pin.translation().x, time:this.elapsed
    })
  }

  standing() {
    return this.pins.filter(({body}) => {
      const {x, y, z} = body.translation()
      const q = body.rotation()
      const up = 1 - 2 * (q.x ** 2 + q.z ** 2)
      return up > 0.8 && y > -0.06 && Math.abs(x) < HALF && Math.abs(z) < END
    }).map(pin => pin.id)
  }

  // A ball committed to a gutter travels below deck and cannot re-enter play.
  enterGutter(side) {
    this.gutter = side
    this.ballShape.setEnabled(false)
    this.ball.setGravityScale(0, true)
    this.ball.setLinvel({x: 0, y: 0, z: Math.min(-1.25, this.ball.linvel().z)}, true)
  }

  step(tilt) {
    if (this.finished) return
    const dx = dead(tilt.x), dz = dead(tilt.z)
    if (!this.started && (Math.abs(dx) > 0.016 || dz < -0.016)) this.started = true
    if (!this.started) return

    this.elapsed += DT
    const p = this.ball.translation(), v = this.ball.linvel()
    if (!this.settling && !this.gutter && !this.impact && Math.abs(p.x) > HALF) {
      this.enterGutter(Math.sign(p.x))
    }

    if (this.gutter) {
      this.gutterTime += DT
      const x = p.x + (this.gutter * GUTTER - p.x) * 0.145
      this.ball.setTranslation({x, y: RADIUS - 0.149 * Math.min(1, this.gutterTime * 6), z: p.z}, true)
    } else if (!this.settling && p.y > 0) {
      // Rolling solid sphere: a = g sin(theta) / (1 + I / mr²).
      // Apply acceleration at the center and enforce no-slip spin on the deck.
      const a = (5 / 7) * 9.81 * DT
      v.x += dx * a
      v.z += dz * a
      const drag = Math.max(0, 1 - (0.044 * DT) / (Math.hypot(v.x, v.z) || 1))
      v.x *= drag
      v.z *= drag
      if (p.z >= END - RADIUS && v.z > 0) v.z = 0
      this.ball.setLinvel(v, true)
    }
    const velocity = this.ball.linvel()
    this.ball.setAngvel({x: velocity.z / RADIUS, y: 0, z: -velocity.x / RADIUS}, true)
    this.world.step(this.events)

    this.speed = Math.hypot(velocity.x, velocity.z)
    if (!this.settling) this.lastSpeed = this.speed
    for (const {id, body} of this.pins) {
      if (this.hits.has(id)) continue
      const {x, y, z} = body.linvel()
      const force = Math.hypot(x, y, z)
      if (force > 0.2) {
        this.impact = true
        this.hits.add(id)
      }
    }

    if (this.impact) this.events.drainContactForceEvents(this.recordContact)

    if (this.settling || this.impact || p.z < -END - RADIUS || this.elapsed > 20) this.settling += DT
    if (this.settling > 0) {
      const moving = this.pins.some(({body}) => {
        const v = body.linvel(), w = body.angvel()
        return body.translation().y > -0.15 &&
          (Math.hypot(v.x, v.y, v.z) > 0.055 || Math.hypot(w.x, w.y, w.z) > 0.28)
      })
      this.finished = this.settling > 3.4 || (this.settling > (this.impact ? 1.25 : 0.27) && !moving)
    }
  }
}
