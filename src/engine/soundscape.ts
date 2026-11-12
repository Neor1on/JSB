/**
 * Paisaje sonoro opcional, sintetizado en el navegador (sin archivos).
 *
 * - Un tono de Shepard–Risset: varias senoidales separadas por octavas con un
 *   volumen en forma de campana. Al desplazarlas todas a la vez, la que sale por
 *   arriba reaparece por abajo sin que se note, y el oído percibe un ascenso (o
 *   descenso) sin fin. Su altura sigue al zoom: acercarse sube, alejarse baja,
 *   y nunca se llega a un extremo, como en el jardín.
 * - Ecos de fondo: una reverberación larga y un retardo que rebota entre los dos
 *   canales, por donde pasa todo el sonido.
 * - En cada decisión cruzada, una nota pentatónica lejana que se pierde en los ecos,
 *   en guiño a la música china que oye Yu Tsun.
 * - En pausa (cámara quieta), el tono infinito se sostiene en la altura en la que
 *   quedó y sobre él aparece una quinta tenue y notas pentatónicas lentas,
 *   construidas desde esa misma altura. Al volver a moverse, la capa de pausa se
 *   retira y el tono retoma su ascenso o descenso desde donde estaba.
 */
const VOICES = 8
const F_MIN = 27.5 // la0: la voz más grave
const CENTER = 3.4 // centro de la campana, en octavas sobre F_MIN (~290 Hz)
const SIGMA = 1.1
/** Log-zoom (natural) que corresponde a una octava: aproximadamente una decisión. */
const LN_PER_OCTAVE = 3.7
const DRONE_LEVEL = 0.05

const PENTATONIC = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3]
const NOTE_BASE = 293.66 // re4
const MIN_NOTE_GAP_S = 0.6
/** Volumen de la quinta sostenida en pausa, relativo a las voces del tono infinito. */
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

  /** Actualiza la altura del tono infinito según el aumento total (log natural). */
  update(logZoom: number) {
    this.logZoom = logZoom
    const ctx = this.ctx
    if (!ctx || !this.enabled) return
    const t = ctx.currentTime
    const shift = logZoom / LN_PER_OCTAVE
    for (let i = 0; i < VOICES; i++) {
      // Posición en octavas, envuelta en [0, VOICES): al envolver, la voz salta de
      // un extremo al otro justo cuando su volumen es prácticamente nulo.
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
   * La altura actual del tono infinito, llevada a una octava media (220–440 Hz):
   * la tónica de la que nace la música de pausa.
   */
  private rootFreq() {
    const shift = this.logZoom / LN_PER_OCTAVE
    const frac = ((shift % 1) + 1) % 1
    return F_MIN * 2 ** (3 + frac)
  }

  /** La cámara se mueve o queda quieta: entra o sale la capa de pausa. */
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

  /** Una nota de la escala pentatónica sobre la tónica actual, lenta y en los ecos. */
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
    // Dos senoidales apenas desafinadas: un batido lento, como una cuerda que vibra.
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

  /** Una nota lejana al cruzar una decisión: aguda hacia el futuro, grave hacia el pasado. */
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

    // Bus de efectos: todo pasa por aquí antes de salir.
    const bus = ctx.createGain()
    bus.gain.value = 1
    const dry = ctx.createGain()
    dry.gain.value = 0.35
    bus.connect(dry).connect(ctx.destination)

    // Reverberación larga: respuesta al impulso de ruido con caída exponencial.
    const reverb = ctx.createConvolver()
    reverb.buffer = impulse(ctx, 7, 2.6)
    const wet = ctx.createGain()
    wet.gain.value = 0.7
    bus.connect(reverb).connect(wet).connect(ctx.destination)

    // Ecos que rebotan entre izquierda y derecha, cada vez más apagados.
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

    // Voces del tono infinito, con un filtro suave y una respiración lenta.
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

    // Quinta sostenida de la capa de pausa (silenciosa mientras la cámara se mueve).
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
