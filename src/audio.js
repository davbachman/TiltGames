// Short synthesized sounds, including a low rumble driven by ball speed.
export class Audio {
  enabled = true
  bindButton(button) {
    const refresh = () => {
      const label = this.enabled ? 'Mute sound' : 'Enable sound'
      button.title = label
      button.setAttribute('aria-label', label)
      button.querySelector('use').setAttribute('href', 'art/icons.svg#' + (this.enabled ? 'audio' : 'mute'))
    }
    const load = () => {
      try { this.enabled = localStorage.getItem('tiltgames-muted') !== 'yes' } catch {}
      refresh()
    }
    load()
    window.addEventListener('pageshow', load)
    button.onclick = () => {
      this.enabled = !this.enabled
      try { localStorage.setItem('tiltgames-muted', this.enabled ? 'no' : 'yes') } catch {}
      refresh()
      if (this.enabled) { this.unlock(); this.note(659) }
      else this.roll(0)
    }
  }

  unlock() {
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    if (!this.ctx) {
      const ctx = this.ctx = new Context()
      const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      const source = ctx.createBufferSource()
      source.buffer = noise
      source.loop = true
      this.filter = ctx.createBiquadFilter()
      this.volume = ctx.createGain()
      this.volume.gain.value = 0
      source.connect(this.filter).connect(this.volume).connect(ctx.destination)
      source.start()
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
  }

  roll(speed) {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    this.filter.frequency.setTargetAtTime(80 + speed * 46, now, .05)
    this.volume.gain.setTargetAtTime(this.enabled ? Math.min(.35, speed * .07) : 0, now, .04)
  }

  note(hz, duration = .14, gain = .07, delay = 0, end = hz, type = 'sine') {
    if (!this.enabled || !this.ctx) return
    const ctx = this.ctx
    const osc = ctx.createOscillator(), amp = ctx.createGain()
    const time = ctx.currentTime + delay
    osc.type = type
    osc.frequency.setValueAtTime(hz,time)
    osc.frequency.exponentialRampToValueAtTime(end,time+duration)
    amp.gain.setValueAtTime(0,time)
    amp.gain.linearRampToValueAtTime(gain,time+.004)
    amp.gain.exponentialRampToValueAtTime(.0001,time+duration)
    osc.connect(amp).connect(ctx.destination)
    osc.start(time)
    osc.stop(time+duration+.01)
  }

  pin(force, id) {
    const level = Math.min(.25, .06 * force)
    this.note(610+29*id, .096, level, 0, 170, 'triangle')
    this.note(1460+id*80, .063, level*.62, .009, 620, 'triangle')
    this.note(230, .135, level, .01, 72)
  }
  celebrate() { [523,659,784,1046].forEach((hz,i) => this.note(hz,.24,.1,i*.083)) }
}
