// A shared output keeps every sound, including scheduled notes, under the
// same mute control. Build the graph only in response to a user gesture.
export class Audio {
  enabled = true

  bindButton(button) {
    this.button = button
    this.message = document.createElement('div')
    this.message.className = 'sound-message'
    this.message.setAttribute('role','status')
    document.body.append(this.message)

    const load = () => {
      try { this.enabled = localStorage.getItem('tiltgames-muted') !== 'yes' } catch {}
      this.restore()
    }
    load()
    window.addEventListener('pageshow',load)
    window.addEventListener('focus',() => { if (this.blocked) this.restore() })
    document.addEventListener('visibilitychange',() => this.restore())
    button.onclick = () => {
      // If Safari interrupted playback, the first tap should retry it.
      this.enabled = !this.enabled || this.blocked
      try { localStorage.setItem('tiltgames-muted', this.enabled ? 'no' : 'yes') } catch {}
      this.confirmSound = this.enabled
      if (this.enabled) {
        this.unlock()
      } else {
        this.refresh()
        this.notify('Sound off')
      }
    }
    document.addEventListener('click', e => {
      const item = e.target.closest('button, a')
      // The start button handles motion permission and game audio itself.
      if (!this.enabled || !item || item === button || item.id === 'start') return
      this.unlock()
      this.note(520,.085,.065,0,820)
    })
  }

  get blocked() {
    return this.failed || Boolean(this.ctx && this.ctx.state !== 'running')
  }

  notify(text) {
    clearTimeout(this.noticeTimer)
    this.message.textContent = text
    this.noticeTimer = setTimeout(() => { this.message.textContent = '' },3000)
  }

  // On iOS the default Web Audio session can follow the ringer switch.
  // Request media playback while sound is in use, and release it on mute.
  playback(active) {
    try {
      const session = navigator.audioSession
      if (!session) return
      if (active && session.type !== 'playback') session.type = 'playback'
      if (!active && session.type === 'playback') session.type = 'auto'
    } catch {
      // Browsers without a writable audio session still support Web Audio.
    }
  }

  refresh() {
    const label = !this.enabled ? 'Enable sound' : this.blocked ? 'Retry sound' : 'Mute sound'
    this.button.title = label
    this.button.setAttribute('aria-label',label)
    const icon = this.enabled && !this.blocked ? 'audio' : 'mute'
    this.button.querySelector('use').setAttribute('href','art/icons.svg#' + icon)
    const audible = this.enabled && !document.hidden
    if (this.output) this.output.gain.setTargetAtTime(audible ? 1 : 0,this.ctx.currentTime,.008)
    if (!audible || this.failed) this.playback(false)
    clearTimeout(this.retryTimer)
    if (audible && this.ctx && !this.blocked && this.confirmSound) {
      // Wait for the context to run before the audible speaker check.
      this.confirmSound = false
      this.note(523,.29,.15,.035)
      this.note(784,.3,.15,.16)
      this.notify('Sound on')
    }
    if (audible && this.blocked) {
      this.retryTimer = setTimeout(() => {
        this.confirmSound = true
        this.notify(this.failed ? 'Audio unavailable. Tap the speaker to retry.' : 'Tap the speaker to resume sound.')
      },900)
    }
  }

  restore() {
    if (this.enabled && !document.hidden && this.ctx) this.unlock()
    else this.refresh()
  }

  unlock() {
    if (document.hidden) return
    if (!this.enabled) {
      if (!this.muteShown) this.notify('Sound is off. Tap the speaker to turn it on.')
      this.muteShown = true
      return
    }
    this.playback(true)
    if (!this.ctx || this.ctx.state === 'closed') {
      const Context = window.AudioContext || window.webkitAudioContext
      let ctx
      try { ctx = new Context() } catch {
        this.failed = true
        this.refresh()
        return
      }
      this.failed = false
      this.ctx = ctx
      this.filter = this.engine = this.volume = this.throttle = null
      this.output = ctx.createGain()
      this.output.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
      ctx.onstatechange = () => this.refresh()
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => this.refresh())
    this.refresh()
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
