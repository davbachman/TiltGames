const radians = Math.PI / 180
const clamp = (n, max) => Math.max(-max, Math.min(n, max))

function neutralPointer(e) {
  return {id: e.pointerId, left: e.clientX, top: e.clientY, x: 0, z: 0}
}

function tiltPointer(pointer, e, radial) {
  const scale = Math.min(130, window.innerHeight * 0.21)
  if (radial) {
    // Keep diagonal headings true regardless of screen shape.
    pointer.x = (e.clientX - pointer.left) / scale * .34
    pointer.z = (e.clientY - pointer.top) / scale * .34
    return
  }
  pointer.x = clamp((e.clientX - pointer.left) / scale * 0.18, 0.46)
  pointer.z = clamp((e.clientY - pointer.top) / scale * 0.4, 0.62)
}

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
  remaining = null

  tap(countdown = false) {
    if (this.remaining === null) this.remaining = countdown ? 3 : 0
  }

  update(dt) {
    if (this.remaining === null) return null
    this.remaining = Math.max(0, this.remaining - dt)
    return Math.ceil(this.remaining)
  }
}

export class Controls {
  keys = new Set()
  sensor = null
  zero = {x:0, z:0}
  stick = null
  pad = null
  releasePointer = ''
  motion = false
  motionProblem = ''
  lastOrientation = -Infinity
  gravitySign = 0
  x = 0
  z = 0
  active = false
  constructor(surface, {radial=false} = {}) {
    this.radial = radial
    const arrows = ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
    window.addEventListener('keydown', e => {
      if (!this.active || !arrows.includes(e.key)) return
      e.preventDefault()
      this.pad = null
      this.keys.add(e.key)
    })
    window.addEventListener('keyup', e => this.keys.delete(e.key))
    window.addEventListener('blur', () => this.clear())
    surface.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return
      this.pad = null
      if (!this.active) {
        // A convertible laptop may also report device orientation.
        this.releasePointer = e.pointerType
        return
      }
      surface.setPointerCapture(e.pointerId)
      this.stick = neutralPointer(e)
    })
    // A one-finger trackpad slide is reported as a mouse move with no
    // buttons. Use the release click as level and hold the tilt at rest.
    const release = e => {
      if (this.stick?.id === e.pointerId) this.stick = null
    }
    surface.addEventListener('pointerup', e => {
      release(e)
      if (e.pointerType === 'mouse' && e.button === 0) this.pad = neutralPointer(e)
    })
    surface.addEventListener('pointercancel', release)
    surface.addEventListener('lostpointercapture', release)
    surface.addEventListener('pointermove', e => {
      if (this.stick) {
        if (this.stick.id === e.pointerId) tiltPointer(this.stick, e, radial)
        return
      }
      if (e.pointerType !== 'mouse' || e.buttons || this.keys.size || this.usingMotion) return
      if (!this.active || !this.pad) this.pad = neutralPointer(e)
      else tiltPointer(this.pad, e, radial)
    })
    surface.addEventListener('pointerleave', e => {
      if (e.pointerType === 'mouse') this.pad = null
    })
  }

  readOrientation = e => {
    if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return
    this.lastOrientation = performance.now()
    this.sensor = gravity(e.beta, e.gamma, screenAngle())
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
    this.sensor = screenAxes(-a.x * scale,a.y * scale,screenAngle())
  }

  disableMotion() {
    window.removeEventListener('deviceorientation', this.readOrientation)
    window.removeEventListener('devicemotion', this.readAcceleration)
    this.motion = false
    this.sensor = null
    this.gravitySign = 0
    this.lastOrientation = -Infinity
  }

  async enableMotion({driving=false, retry=false} = {}) {
    const orientation = window.DeviceOrientationEvent
    const motion = driving && window.DeviceMotionEvent
    if (!orientation && !motion) {
      this.motionProblem = 'unavailable'
      return
    }
    // Request permission synchronously within the tap. Safari normally
    // shares this grant across both APIs. Only request one per gesture.
    const api = motion?.requestPermission && (retry || !orientation?.requestPermission)
      ? motion : orientation
    this.motionProblem = ''
    try {
      if (api?.requestPermission && await api.requestPermission() !== 'granted') {
        this.motionProblem = 'denied'
        return
      }
    } catch {
      this.motionProblem = 'error'
      return
    }
    this.motion = true
    window.addEventListener('deviceorientation', this.readOrientation)
    if (driving) window.addEventListener('devicemotion', this.readAcceleration)
    if (navigator.maxTouchPoints) {
      const until = performance.now() + (driving ? 2400 : 1500)
      while (!this.sensor && performance.now() < until) {
        await new Promise(resolve => setTimeout(resolve,50))
      }
      if (!this.sensor) this.motionProblem = 'waiting'
    }
  }

  async startDrive({touchOnly=false} = {}) {
    // A tap on a button can produce a mouse click in Safari. Only bowling
    // uses the pointer that released the ball to select the input source.
    if (touchOnly) this.disableMotion()
    else if (!this.motion) await this.enableMotion({driving:true})
    this.clear()
    this.releasePointer = ''
    this.zero = this.sensor
    this.x = this.z = 0
    this.active = true
  }

  // Start from the actual tilt at release, including after a pause.
  sync() {
    this.x = this.usingMotion ? clamp(this.sensor.x, 0.65) : 0
    this.z = this.usingMotion ? clamp(this.sensor.z, 0.65) : 0
  }

  clear() { this.keys.clear(); this.stick = null; this.pad = null }
  get usingMotion() { return this.releasePointer !== 'mouse' && this.motion && Boolean(this.sensor) }
  get trackpad() {
    return this.active && !this.usingMotion && !this.stick && !this.keys.size ? this.pad : null
  }

  update(dt) {
    const key = direction => Number(this.keys.has('Arrow' + direction))
    if (!this.zero && this.sensor) this.zero = this.sensor
    const input = this.stick || (this.keys.size ? {
      x: (key('Right') - key('Left')) * (this.radial ? .34 : .14),
      z: (key('Down') - key('Up')) * .34
    } : this.usingMotion ? this.sensor : this.trackpad)
    const offset = input === this.sensor && this.usingMotion ? this.zero : null
    const follow = 1 - Math.exp(-dt * 15)
    this.x += (clamp((input?.x ?? 0) - (offset?.x ?? 0), 0.65) - this.x) * follow
    this.z += (clamp((input?.z ?? 0) - (offset?.z ?? 0), 0.65) - this.z) * follow
  }
}
