// A shared output keeps every sound, including scheduled notes, under the
// same mute control. Build the graph only in response to a user gesture.
export class Audio {
  enabled = true

  bindButton(button) {
    const refresh = () => {
      const label = this.enabled ? 'Mute sound' : 'Enable sound'
      button.title = label
      button.setAttribute('aria-label', label)
      button.querySelector('use').setAttribute('href', 'art/icons.svg#' + (this.enabled ? 'audio' : 'mute'))
      this.updateOutput()
    }
    const load = () => {
      try { this.enabled = localStorage.getItem('tiltgames-muted') !== 'yes' } catch {}
      refresh()
    }
    load()
    window.addEventListener('pageshow', load)
    document.addEventListener('visibilitychange', () => this.updateOutput())
    button.onclick = () => {
      this.enabled = !this.enabled
      try { localStorage.setItem('tiltgames-muted', this.enabled ? 'no' : 'yes') } catch {}
      refresh()
      if (this.enabled) { this.unlock(); this.note(659) }
    }
    document.addEventListener('click', e => {
      const item = e.target.closest('button, a')
      // The start button handles motion permission and game audio itself.
      if (!item || item === button || item.id === 'start') return
      this.unlock()
      this.note(520,.085,.065,0,820)
    })
  }

  updateOutput() {
    if (!this.output) return
    const audible = this.enabled && !document.hidden
    this.output.gain.setTargetAtTime(audible ? 1 : 0,this.ctx.currentTime,.008)
  }

  unlock() {
    if (!this.enabled) return
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    if (!this.ctx) {
      let ctx
      try { ctx = new Context() } catch { return }
      this.ctx = ctx
      this.output = ctx.createGain()
      this.output.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
      this.updateOutput()
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
  }

  // Reuse a noise buffer for rolling surfaces, spray and short impacts.
  noise() {
    const ctx = this.ctx
    if (!this.buffer) {
      this.buffer = ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
      const data = this.buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    const source = ctx.createBufferSource()
    source.buffer = this.buffer
    return source
  }

  surface(cutoff,level) {
    if (!this.ctx) return
    const ctx = this.ctx
    if (!this.filter) {
      const source = this.noise()
      source.loop = true
      this.filter = ctx.createBiquadFilter()
      this.volume = ctx.createGain()
      this.volume.gain.value = 0
      source.connect(this.filter).connect(this.volume).connect(this.output)
      source.start()
    }
    this.filter.frequency.setTargetAtTime(cutoff,ctx.currentTime,.06)
    this.volume.gain.setTargetAtTime(level,ctx.currentTime,.04)
  }

  stop() {
    if (this.volume) this.volume.gain.setTargetAtTime(0,this.ctx.currentTime,.015)
    if (this.throttle) this.throttle.gain.setTargetAtTime(0,this.ctx.currentTime,.015)
  }

  roll(speed) {
    this.surface(100 + speed * 75, Math.min(.38,speed * .085))
  }

  motor(speed,boat = false) {
    const ctx = this.ctx
    if (!ctx) return
    if (!this.engine) {
      this.engine = ctx.createOscillator()
      // The boat has a low pulsing propeller. The car has a brighter exhaust.
      const harmonics = boat ? [0,1,.25,.52,.12,.2] : [0,.6,.8,.45,.24,.33,.13,.15]
      this.engine.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(harmonics.length),new Float32Array(harmonics)))
      this.throttle = ctx.createGain()
      this.throttle.gain.value = 0
      this.engine.connect(this.throttle).connect(this.output)
      this.engine.start()
    }
    const hz = boat ? 45 + speed * 65 : 60 + speed * 105
    this.engine.frequency.setTargetAtTime(hz,ctx.currentTime,.09)
    this.throttle.gain.setTargetAtTime(.035 + speed * .052,ctx.currentTime,.07)
  }

  impact(cutoff,level,duration) {
    if (!this.ctx || !this.enabled) return
    const ctx = this.ctx, now = ctx.currentTime
    const burst = this.noise(), filter = ctx.createBiquadFilter(), amp = ctx.createGain()
    filter.frequency.value = cutoff
    amp.gain.setValueAtTime(level,now)
    amp.gain.exponentialRampToValueAtTime(.0001,now+duration)
    burst.connect(filter).connect(amp).connect(this.output)
    burst.start(now)
    burst.stop(now+duration)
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
    osc.connect(amp).connect(this.output)
    osc.start(time)
    osc.stop(time+duration+.01)
  }

  pin(force, id) {
    const level = Math.min(.25, .06 * force)
    this.impact(3400,level,.09)
    this.note(610+29*id, .096, level, 0, 170, 'triangle')
    this.note(1460+id*80, .063, level*.62, .009, 620, 'triangle')
    this.note(230, .135, level, .01, 72)
  }

  turn(player) {
    const base = player === 0 ? 392 : 523
    this.note(base,.25,.11)
    this.note(base*1.5,.32,.1,.12)
  }

  celebrate() { [523,659,784,1046].forEach((hz,i) => this.note(hz,.24,.1,i*.083)) }
}
