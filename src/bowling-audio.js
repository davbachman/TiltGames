import {Audio} from './audio.js'
import {END} from './physics.js'

const random = () => Math.random()*2-1
const pan = x => Math.max(-.8,Math.min(.8,x*.64))

// Each material vibrates in several inharmonic modes. Each triplet gives
// frequency (Hz), relative strength and decay time (ms). Both impacts
// excite the wooden pin body around 250–550 Hz. Let that knock outlast
// the brief crack of the coating, with a lower thud under a direct hit.
const modes = {
  ball: [[138,.82,23],[246,1,18],[369,.86,16],[518,.76,13],[805,.67,8],[1230,.61,5],[1970,.69,4],[3650,.56,2]],
  pin:  [[253,.72,17],[374,1,15],[531,.88,12],[747,.64,9],[962,.56,7],[1440,.66,5],[2130,.87,4],[3820,.7,2]],
  deck: [[116,.48,30],[238,.8,16],[383,.6,12],[744,.78,9],[1206,.5,6],[2510,.32,4]],
  drop: [[76,1,45],[125,.72,33],[207,.55,23],[315,.48,17],[576,.26,9],[1020,.1,4]],
  gutter: [[142,.56,42],[304,1,36],[524,.75,19],[1130,.5,13],[1610,.38,9],[3230,.32,7]]
}

// Render short sounds into reusable buffers once per audio context. Feed
// each resonator a sharp impulse for a knock or a rough surface for a roll.
function render(ctx, bands, rolling = false) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1,Math.ceil(rate*(rolling ? 1.8 : .28)),rate)
  const out = buffer.getChannelData(0)
  const drive = new Float32Array(out.length)
  for (let i=0;i<out.length;i++) {
    const t = i/rate
    if (rolling) {
      // Uneven contact patches and occasional seams pass under the ball.
      const patch = t % .3
      drive[i] = random() * (.8 + .25*Math.cos(21*t) + 1.6*Math.exp(-patch*150))
      if (Math.random()<90/rate) drive[i] += 8*random()
    } else {
      drive[i] = random()*(Math.exp(-t*580) + .09*Math.exp(-t*58))
    }
  }
  if (!rolling) drive[0] = 5
  for (const [hz,weight,ms] of bands) {
    const r = Math.exp(-1000/(rate*ms))
    const angle = 2*Math.PI*hz/rate
    const a = 2*r*Math.cos(angle), b = r*r
    const gain = weight*Math.sin(angle)*(rolling ? Math.sqrt(1-b) : 1)
    let last = 0, prev = 0
    for (let i=0;i<out.length;i++) {
      const v = a*last - b*prev + drive[i]*gain
      out[i] += v
      prev = last
      last = v
    }
  }
  let peak = 0
  for (let i=0;i<out.length;i++) {
    if (rolling) out[i] *= Math.min(1,i/(rate*.01),(out.length-1-i)/(rate*.01))
    peak = Math.max(peak,Math.abs(out[i]))
  }
  for (let i=0;i<out.length;i++) out[i] /= peak
  return buffer
}

// Short wall reflections followed by a diffuse stereo tail. Share one
// convolver across all the hits, even when the entire rack goes down.
function reflections(ctx) {
  const rate = ctx.sampleRate
  const room = ctx.createBuffer(2,Math.ceil(rate*.8),rate)
  for (let channel=0;channel<2;channel++) {
    const data = room.getChannelData(channel)
    let low = 0
    for (let i=Math.floor(.025*rate);i<data.length;i++) {
      low = .55*low + .45*random()
      data[i] = low*.018*Math.sqrt(48000/rate)*Math.exp(-i/(.126*rate))
    }
    for (const delay of [.014,.022,.033,.05,.073]) {
      data[Math.floor((delay+.003*random())*rate)] += .2*Math.exp(-delay*17)
    }
  }
  return room
}

export class BowlingAudio extends Audio {
  effects = new Set()

  unlock() {
    super.unlock()
    const ctx = this.ctx
    if (!ctx || !this.enabled || this.mix?.context === ctx) return
    this.effects.clear()
    this.moving = null
    this.mix = ctx.createGain()
    this.mix.gain.value = .85
    this.mix.connect(this.output)
    const room = ctx.createConvolver()
    room.normalize = false
    room.buffer = reflections(ctx)
    this.mix.connect(room).connect(this.output)
    this.samples = {}
    for (const [name,bands] of Object.entries(modes)) this.samples[name] = render(ctx,bands)
    this.samples.wood = render(ctx,[[93,.92,12],[172,.96,8],[316,.8,4],[520,.5,2],[1080,.25,1],[2160,.11,.7]],true)
    this.samples.channel = render(ctx,[[125,.6,12],[264,1,10],[519,.65,5],[912,.4,2],[1820,.28,1]],true)

    // Vary the contact noise without changing the underlying pin resonances.
    // Cycle through the takes so consecutive hits never repeat the same attack.
    for (const name of ['ball','pin']) {
      this.samples[name] = [this.samples[name],render(ctx,modes[name]),render(ctx,modes[name])]
    }
  }

  voice(name,x,volume,rate,delay = 0,loop = false) {
    const ctx = this.ctx
    const source = ctx.createBufferSource(), level = ctx.createGain(), position = ctx.createStereoPanner()
    const sample = this.samples[name]
    if (Array.isArray(sample)) {
      source.buffer = sample.shift()
      sample.push(source.buffer)
    } else source.buffer = sample
    source.loop = loop
    source.playbackRate.value = rate
    level.gain.value = volume
    position.pan.value = pan(x)
    source.connect(level).connect(position).connect(this.mix)
    if (!loop) {
      this.effects.add(source)
      source.onended = () => this.effects.delete(source)
    }
    source.start(ctx.currentTime+delay)
    return {source,level,position}
  }

  release() {
    this.caught = false
    if (!this.enabled || this.blocked || !this.mix) return
    this.voice('drop',0,.62,.98+.04*random())
    this.voice('deck',0,.12,.76,.073)
  }

  gutter(side) {
    if (!this.enabled || this.blocked || !this.mix) return
    this.voice('gutter',side,.48,.99+.06*random())
    this.voice('gutter',side,.19,.88,.087)
  }

  // A muted mechanical sweep and latch during the pause between balls.
  pinsetter() {
    if (!this.enabled || this.blocked || !this.mix) return
    const now = this.ctx.currentTime
    const {source,level} = this.voice('channel',0,0,.54)
    level.gain.setValueAtTime(0,now)
    level.gain.linearRampToValueAtTime(.08,now+.19)
    level.gain.linearRampToValueAtTime(.04,now+.48)
    level.gain.linearRampToValueAtTime(0,now+.61)
    source.playbackRate.setValueAtTime(.54,now)
    source.playbackRate.linearRampToValueAtTime(.8,now+.44)
    source.stop(now+.62)
    this.voice('gutter',0,.11,.67,.49)
    this.voice('drop',0,.16,.85,.55)
  }

  roll(lane) {
    const {x,z} = lane.ball.translation()
    const reachedPit = z < -END && !this.caught
    if (reachedPit) this.caught = true
    if (!this.enabled || this.blocked || !this.mix) {
      lane.contacts.length = 0
      this.stop()
      return
    }
    // Keep the timing of individual 120 Hz contacts within a display frame.
    const first = lane.contacts[0]?.time
    let previous, simultaneous = 0
    for (const {kind,impulse,x,time} of lane.contacts) {
      // Contacts in the same physics step would otherwise stack identical
      // attacks. Spread their arrivals slightly and soften the later hits.
      simultaneous = time === previous ? simultaneous+1 : 0
      previous = time
      const strength = Math.min(1,Math.sqrt(impulse/6))
      const level = kind === 'deck' ? .35 : kind === 'pin' ? .56 : .7
      const gain = level*strength / Math.sqrt(1 + simultaneous*.5)
      this.voice(kind,x,gain,.98+.075*random()+.04*strength,time-first+.003*simultaneous)
    }
    lane.contacts.length = 0
    if (reachedPit) this.voice('drop',x,.32,.68)
    if (this.caught || lane.settling || lane.speed < .06) return this.stop()

    const speed = Math.min(1,lane.speed/6)
    const rate = .55 + .79*speed
    const surface = lane.gutter ? 'channel' : 'wood'
    if (this.moving?.source.buffer !== this.samples[surface]) {
      this.stop()
      this.moving = this.voice(surface,x,0,rate,0,true)
    }
    const {source,level,position} = this.moving
    const now = this.ctx.currentTime
    source.playbackRate.setTargetAtTime(rate,now,.055)
    level.gain.setTargetAtTime((lane.gutter ? .41 : .30)*Math.sqrt(speed),now,.035)
    position.pan.setTargetAtTime(pan(x),now,.04)
  }

  stop() {
    if (!this.moving) return
    const {source,level} = this.moving
    const now = this.ctx.currentTime
    level.gain.setTargetAtTime(0,now,.012)
    source.stop(now+.08)
    this.moving = null
  }

  pause() {
    this.stop()
    for (const source of this.effects) source.stop()
    this.effects.clear()
  }
}
