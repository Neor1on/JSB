/**
 * Optional soundscape, synthesised in the browser (no audio files).
 *
 * - A Shepard–Risset tone: several sine waves an octave apart under a
 *   bell-shaped volume. Shifting them all at once, the one leaving at the top
 *   reappears at the bottom unnoticed, and the ear perceives an endless ascent
 *   (or descent). Its pitch follows the zoom: zooming in rises, zooming out
 *   falls, and no end is ever reached, as in the garden.
 * - Background echoes: a long reverb and a delay bouncing between the two
 *   channels, which all the sound goes through.
 * - At each decision crossed, a distant pentatonic note that fades into the
 *   echoes, a nod to the Chinese music Yu Tsun hears.
 * - When paused (camera still), the endless tone holds the pitch it reached and
 *   a faint fifth and slow pentatonic notes appear over it, built from that same
 *   pitch. When moving again, the pause layer withdraws and the tone resumes its
 *   ascent or descent from where it was.
 */
const VOICES = 8
const F_MIN = 27.5 // A0: the lowest voice
const CENTER = 3.4 // centre of the bell, in octaves above F_MIN (~290 Hz)
const SIGMA = 1.1
/** Natural log-zoom matching one octave: roughly one decision. */
const LN_PER_OCTAVE = 3.7
const DRONE_LEVEL = 0.05

const PENTATONIC = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3]
const NOTE_BASE = 293.66 // D4
const MIN_NOTE_GAP_S = 0.6
/** Volume of the fifth held while paused, relative to the voices of the endless tone. */
const HOLD_LEVEL = 0.35

export class Soundscape {
  private ctx: AudioContext | null = null
  private oscs: OscillatorNode[] = []
  private gains: GainNode[] = []
  private positions: number[] = []
  private drone: GainNode | null = null
  private bus: GainNode | null = null
  private lastNote = 0
  private logZoom = 0
  private moving = true
  private hold: OscillatorNode | null = null
  private holdGain: GainNode | null = null
  private pauseTimer = 0
  enabled = false

  async enable() {
    if (!this.ctx) this.build()
    const ctx = this.ctx!
    await ctx.resume()
    const t = ctx.currentTime
    this.drone!.gain.cancelScheduledValues(t)
    this.drone!.gain.setTargetAtTime(DRONE_LEVEL, t, 1.2)
    this.enabled = true
    this.update(this.logZoom)
    this.setMoving(this.moving)
  }

  disable() {
    if (!this.ctx || !this.drone) return
    const t = this.ctx.currentTime
    this.drone.gain.setTargetAtTime(0, t, 0.4)
    this.holdGain?.gain.setTargetAtTime(0, t, 0.4)
    window.clearTimeout(this.pauseTimer)
    this.enabled = false
    const ctx = this.ctx
    window.setTimeout(() => {
      if (!this.enabled) void ctx.suspend()
    }, 2500)
  }

  /** Updates the pitch of the endless tone from the total magnification (natural log). */
  update(logZoom: number) {
    this.logZoom = logZoom
    const ctx = this.ctx
    if (!ctx || !this.enabled) return
    const t = ctx.currentTime
    const shift = logZoom / LN_PER_OCTAVE
    for (let i = 0; i < VOICES; i++) {
      // Position in octaves, wrapped into [0, VOICES): on wrapping, the voice jumps
      // from one end to the other just when its volume is practically zero.
      const pos = (((i + shift) % VOICES) + VOICES) % VOICES
      const freq = F_MIN * 2 ** pos
      const gain = Math.exp(-((pos - CENTER) ** 2) / (2 * SIGMA * SIGMA))
      const jumped = Math.abs(pos - this.positions[i]) > VOICES / 2
      this.positions[i] = pos
      if (jumped) this.oscs[i].frequency.setValueAtTime(freq, t)
      else this.oscs[i].frequency.setTargetAtTime(freq, t, 0.25)
      this.gains[i].gain.setTargetAtTime(gain, t, 0.25)
    }
    this.hold?.frequency.setTargetAtTime(this.rootFreq() * 1.5, t, 0.4)
  }

  /**
   * The current pitch of the endless tone, brought to a middle octave
   * (220–440 Hz): the tonic the pause music grows from.
   */
  private rootFreq() {
    const shift = this.logZoom / LN_PER_OCTAVE
    const frac = ((shift % 1) + 1) % 1
    return F_MIN * 2 ** (3 + frac)
  }

  /** The camera moves or stands still: the pause layer comes in or out. */
  setMoving(moving: boolean) {
    this.moving = moving
    const ctx = this.ctx
    if (!ctx || !this.enabled || !this.holdGain) return
    const t = ctx.currentTime
    window.clearTimeout(this.pauseTimer)
    if (moving) {
      this.holdGain.gain.setTargetAtTime(0, t, 0.6)
      return
    }
    this.holdGain.gain.setTargetAtTime(HOLD_LEVEL, t, 2.2)
    const loop = () => {
      this.pauseNote()
      this.pauseTimer = window.setTimeout(loop, 2400 + Math.random() * 2200)
    }
    this.pauseTimer = window.setTimeout(loop, 1600)
  }

  /** A note of the pentatonic scale over the current tonic, slow and in the echoes. */
  private pauseNote() {
    const ctx = this.ctx
    if (!ctx || !this.enabled || !this.bus || this.moving) return
    const now = ctx.currentTime
    const degree = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)]
    const octave = [0.5, 1, 1, 2][Math.floor(Math.random() * 4)]
    const freq = this.rootFreq() * degree * octave
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, now)
    env.gain.exponentialRampToValueAtTime(0.03, now + 0.6)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 6)
    env.connect(this.bus)
    // Two slightly detuned sine waves: a slow beat, like a vibrating string.
    for (const detune of [-4, 4]) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = freq
      osc.detune.value = detune
      osc.connect(env)
      osc.start(now)
      osc.stop(now + 6.1)
    }
  }

  /** A distant note when crossing a decision: high towards the future, low towards the past. */
  note(direction: number) {
    const ctx = this.ctx
    if (!ctx || !this.enabled || !this.bus) return
    const now = ctx.currentTime
    if (now - this.lastNote < MIN_NOTE_GAP_S) return
    this.lastNote = now

    const degree = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)]
    const freq = NOTE_BASE * degree * (direction > 0 ? 2 : 1)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, now)
    env.gain.exponentialRampToValueAtTime(0.045, now + 0.03)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 4)
    env.connect(this.bus)
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = freq
    osc.connect(env)
    osc.start(now)
    osc.stop(now + 4.1)
  }

  private build() {
    const ctx = new AudioContext()
    this.ctx = ctx

    // Effects bus: everything goes through here before leaving.
    const bus = ctx.createGain()
    bus.gain.value = 1
    const dry = ctx.createGain()
    dry.gain.value = 0.35
    bus.connect(dry).connect(ctx.destination)

    // Long reverb: impulse response of noise with exponential decay.
    const reverb = ctx.createConvolver()
    reverb.buffer = impulse(ctx, 7, 2.6)
    const wet = ctx.createGain()
    wet.gain.value = 0.7
    bus.connect(reverb).connect(wet).connect(ctx.destination)

    // Echoes bouncing between left and right, ever more muffled.
    const merger = ctx.createChannelMerger(2)
    const left = ctx.createDelay(2)
    const right = ctx.createDelay(2)
    left.delayTime.value = 0.47
    right.delayTime.value = 0.71
    const fbL = ctx.createGain()
    const fbR = ctx.createGain()
    fbL.gain.value = 0.48
    fbR.gain.value = 0.48
    const damp = ctx.createBiquadFilter()
    damp.type = 'lowpass'
    damp.frequency.value = 1600
    const echoIn = ctx.createGain()
    echoIn.gain.value = 0.5
    bus.connect(echoIn).connect(damp)
    damp.connect(left)
    left.connect(fbL).connect(right)
    right.connect(fbR).connect(left)
    left.connect(merger, 0, 0)
    right.connect(merger, 0, 1)
    merger.connect(reverb)
    merger.connect(ctx.destination)

    // Voices of the endless tone, with a soft filter and a slow breath.
    const drone = ctx.createGain()
    drone.gain.value = 0
    const soft = ctx.createBiquadFilter()
    soft.type = 'lowpass'
    soft.frequency.value = 2000
    const breath = ctx.createGain()
    breath.gain.value = 0.85
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.045
    const lfoDepth = ctx.createGain()
    lfoDepth.gain.value = 0.15
    lfo.connect(lfoDepth).connect(breath.gain)
    lfo.start()
    soft.connect(breath).connect(drone).connect(bus)

    for (let i = 0; i < VOICES; i++) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      const g = ctx.createGain()
      g.gain.value = 0
      osc.connect(g).connect(soft)
      osc.start()
      this.oscs.push(osc)
      this.gains.push(g)
      this.positions.push(i)
    }

    // Held fifth of the pause layer (silent while the camera moves).
    const holdGain = ctx.createGain()
    holdGain.gain.value = 0
    const hold = ctx.createOscillator()
    hold.type = 'sine'
    hold.frequency.value = this.rootFreq() * 1.5
    hold.connect(holdGain).connect(soft)
    hold.start()

    this.drone = drone
    this.bus = bus
    this.hold = hold
    this.holdGain = holdGain
  }
}

function impulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch)
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay
    }
  }
  return buf
}
