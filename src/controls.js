const radians = Math.PI / 180
const clamp = (n, max) => Math.max(-max, Math.min(n, max))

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
  stick = null
  motion = false
  x = 0
  z = 0
  active = false
  constructor(surface) {
    const arrows = ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
    window.addEventListener('keydown', e => {
      if (!this.active || !arrows.includes(e.key)) return
      e.preventDefault()
      this.keys.add(e.key)
    })
    window.addEventListener('keyup', e => this.keys.delete(e.key))
    window.addEventListener('blur', () => this.clear())
    surface.addEventListener('pointerdown', e => {
      if (!this.active || !e.isPrimary || e.button !== 0) return
      surface.setPointerCapture(e.pointerId)
      this.stick = {id: e.pointerId, left: e.clientX, top: e.clientY, x: 0, z: 0}
    })
    surface.addEventListener('pointermove', e => {
      const stick = this.stick
      if (stick?.id !== e.pointerId) return
      const scale = Math.min(130, innerHeight * 0.21)
      stick.x = clamp((e.clientX - stick.left) / scale * 0.18, 0.46)
      stick.z = clamp((e.clientY - stick.top) / scale * 0.4, 0.62)
    })
    surface.addEventListener('lostpointercapture', () => this.stick = null)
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

  // Start from the actual tilt at release, including after a pause.
  sync() {
    this.x = clamp(this.sensor?.x ?? 0, 0.65)
    this.z = clamp(this.sensor?.z ?? 0, 0.65)
  }

  clear() { this.keys.clear(); this.stick = null }
  get usingMotion() { return this.motion && Boolean(this.sensor) }

  update(dt) {
    const key = direction => Number(this.keys.has('Arrow' + direction))
    const input = this.stick || (this.keys.size ? {
      x: (key('Right') - key('Left')) * 0.14, z: (key('Down') - key('Up')) * 0.34
    } : this.sensor)
    const follow = 1 - Math.exp(-dt * 15)
    this.x += (clamp(input?.x ?? 0, 0.65) - this.x) * follow
    this.z += (clamp(input?.z ?? 0, 0.65) - this.z) * follow
  }
}
