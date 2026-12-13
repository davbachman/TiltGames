const radians = Math.PI / 180
const clamp = n => Math.max(-.65, Math.min(n, .65))

// Components of gravity in the currently visible screen's coordinate system.
// Positive x points right. Positive z goes toward the bottom edge.
export function gravity(beta, gamma, angle = 0) {
  const x = Math.sin(gamma * radians) * Math.cos(beta * radians)
  const z = Math.sin(beta * radians)
  return screenAxes(x,z,angle)
}

function screenAxes(x,z,angle) {
  const c = Math.cos(angle * radians), s = Math.sin(angle * radians)
  return { x: x * c + z * s, z: z * c - x * s }
}

const screenAngle = () => window.screen?.orientation?.angle ?? window.orientation ?? 0

export class BallRelease {
  armed = false
  remaining = null

  update(dt, z, countdown) {
    // A held forward tilt must not launch the next ball. Leave a gap
    // between level and release so small sensor fluctuations are harmless.
    if (this.remaining === null) {
      if (z >= -.04) this.armed = true
      if (!this.armed || z > -.10) return null
      this.remaining = countdown ? 3 : 0
    }
    this.remaining = Math.max(0, this.remaining - dt)
    return Math.ceil(this.remaining)
  }
}

export class Controls {
  sensor = null
  zero = {x:0, z:0}
  lastOrientation = -Infinity
  gravitySign = 0
  x = 0
  z = 0

  get supported() {
    return Boolean(window.DeviceOrientationEvent || window.DeviceMotionEvent)
  }

  sample(tilt) {
    const first = !this.sensor
    this.sensor = tilt
    if (first) this.onReady?.()
  }

  readOrientation = e => {
    if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return
    this.lastOrientation = performance.now()
    this.sample(gravity(e.beta, e.gamma, screenAngle()))
  }

  // Some browsers deliver gravity but no usable orientation angles. Prefer
  // orientation when both streams run, so they never compete for steering.
  readAcceleration = e => {
    if (performance.now() - this.lastOrientation < 500) return
    const a = e.accelerationIncludingGravity
    if (!a || ![a.x,a.y,a.z].every(Number.isFinite)) return
    const length = Math.hypot(a.x,a.y,a.z)
    if (length < 1) return
    // iOS and Android can report opposite signs with the screen face up.
    // Keep the initial convention even if the phone tips through vertical.
    if (!this.gravitySign) this.gravitySign = Math.sign(a.z) || 1
    const scale = this.gravitySign / length
    this.sample(screenAxes(-a.x * scale,a.y * scale,screenAngle()))
  }

  async enableMotion(retry = false) {
    if (!this.supported) return 'unavailable'
    if (retry) {
      window.removeEventListener('deviceorientation', this.readOrientation)
      window.removeEventListener('devicemotion', this.readAcceleration)
    }
    // Request permission synchronously within the tap. Safari normally
    // shares this grant across both APIs. Only request one per gesture.
    const orientation = window.DeviceOrientationEvent
    const motion = window.DeviceMotionEvent
    const api = motion?.requestPermission && (retry || !orientation?.requestPermission)
      ? motion : orientation
    try {
      if (api?.requestPermission && await api.requestPermission() !== 'granted') return 'denied'
    } catch {
      return 'error'
    }
    window.addEventListener('deviceorientation', this.readOrientation)
    window.addEventListener('devicemotion', this.readAcceleration)
  }

  // Races and puzzles are relative to the starting pose. Bowling keeps
  // absolute gravity, even when the ball is released on an incline.
  calibrate() {
    if (!this.sensor) return false
    this.zero = this.sensor
    this.x = this.z = 0
    return true
  }

  sync() {
    this.x = clamp(this.sensor.x)
    this.z = clamp(this.sensor.z)
  }

  update(dt) {
    if (!this.sensor) return
    const follow = 1 - Math.exp(-dt * 15)
    this.x += (clamp(this.sensor.x - this.zero.x) - this.x) * follow
    this.z += (clamp(this.sensor.z - this.zero.z) - this.z) * follow
  }
}
