const radians = Math.PI / 180
const clamp = (n, max) => Math.max(-max, Math.min(n, max))

function neutralPointer(e) {
  return {id: e.pointerId, left: e.clientX, top: e.clientY, x: 0, z: 0}
}

function tiltPointer(pointer, e) {
  const scale = Math.min(130, window.innerHeight * 0.21)
  pointer.x = clamp((e.clientX - pointer.left) / scale * 0.18, 0.46)
  pointer.z = clamp((e.clientY - pointer.top) / scale * 0.4, 0.62)
}

// Components of gravity in the currently visible screen's coordinate system.
// Positive x points right. Positive z goes toward the bottom edge.
export function gravity(beta, gamma, angle = 0) {
  const x = Math.sin(gamma * radians) * Math.cos(beta * radians)
  const z = Math.sin(beta * radians)
  const c = Math.cos(angle * radians), s = Math.sin(angle * radians)
  return { x: x * c + z * s, z: z * c - x * s }
}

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
  x = 0
  z = 0
  active = false
  constructor(surface) {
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
    surface.addEventListener('pointerup', e => {
      if (e.pointerType === 'mouse' && e.button === 0) this.pad = neutralPointer(e)
    })
    surface.addEventListener('pointermove', e => {
      if (this.stick) {
        if (this.stick.id === e.pointerId) tiltPointer(this.stick, e)
        return
      }
      if (e.pointerType !== 'mouse' || e.buttons || this.keys.size || this.usingMotion) return
      if (!this.active || !this.pad) this.pad = neutralPointer(e)
      else tiltPointer(this.pad, e)
    })
    surface.addEventListener('pointerleave', e => {
      if (e.pointerType === 'mouse') this.pad = null
    })
    surface.addEventListener('lostpointercapture', e => {
      if (this.stick?.id === e.pointerId) this.stick = null
    })
  }

  async enableMotion() {
    const api = window.DeviceOrientationEvent
    if (!api) return
    try {
      // iOS requires this request inside the Start Game tap.
      if (api.requestPermission && await api.requestPermission() !== 'granted') {
        return
      }
      this.motion = true
      window.addEventListener('deviceorientation', e => {
        if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return
        this.sensor = gravity(e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0)
      })
      if (navigator.maxTouchPoints) {
        await new Promise(resolve => {
          const start = performance.now()
          const timer = setInterval(() => {
            if (this.sensor || performance.now() - start > 1500) {
              clearInterval(timer)
              resolve()
            }
          }, 50)
        })
      }
    } catch {
      this.motion = false
    }
  }

  async startDrive() {
    // A tap on a button can produce a mouse click in Safari. Only bowling
    // uses the pointer that released the ball to select the input source.
    if (!this.motion) await this.enableMotion()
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
      x: (key('Right') - key('Left')) * 0.14, z: (key('Down') - key('Up')) * 0.34
    } : this.usingMotion ? this.sensor : this.trackpad)
    const offset = input === this.sensor && this.usingMotion ? this.zero : null
    const follow = 1 - Math.exp(-dt * 15)
    this.x += (clamp((input?.x ?? 0) - (offset?.x ?? 0), 0.65) - this.x) * follow
    this.z += (clamp((input?.z ?? 0) - (offset?.z ?? 0), 0.65) - this.z) * follow
  }
}
