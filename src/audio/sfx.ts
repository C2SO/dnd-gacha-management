import { ref } from 'vue'

/**
 * Every sound in the show, synthesized on the spot. No audio files means nothing to download,
 * nothing to license, and nothing to fall out of sync with the repo.
 *
 * The brief is a cyberpunk stadium: heavy machinery and detuned synths on the floor, a crowd in
 * the seats, and a building big enough to answer back. Bare square and triangle waves are what
 * made it sound like a handheld console, so nothing here uses one.
 *
 * People talk over this for hours and summon dozens of times, so loudness is earned: an ordinary
 * draw is a quiet, dry bit of machinery, and the crowd and the horn are kept for a 5★.
 */

const MUTE_KEY = 'even-odds-muted'

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

export const muted = ref(readMuted())

let context: AudioContext | null = null
let master: GainNode
let wet: GainNode
let noise: AudioBuffer

const LEVEL = 0.6

/** A big concrete bowl: a few hard slaps off the far stands, then a long tail that goes dark. */
function stadium(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 3.2)
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel)
    let last = 0
    for (let i = 0; i < length; i++) {
      const age = i / length
      const dark = 0.25 + age * 0.7
      last = last * dark + (Math.random() * 2 - 1) * (1 - dark)
      data[i] = last * (1 - age) ** 2.6
    }
    for (const [at, level] of [[0.083, 0.5], [0.171, 0.38], [0.294, 0.26]]) {
      const start = Math.floor((at + channel * 0.011) * ctx.sampleRate)
      for (let i = 0; i < 380; i++) data[start + i] += (Math.random() * 2 - 1) * level * (1 - i / 380)
    }
  }
  return impulse
}

/** Pink-ish noise, shared by everything that hisses, slams or cheers. */
function pink(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let [a, b, c] = [0, 0, 0]
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1
    a = 0.997 * a + white * 0.029
    b = 0.963 * b + white * 0.082
    c = 0.57 * c + white * 0.27
    data[i] = (a + b + c + white * 0.18) * 1.5
  }
  return buffer
}

/** Browsers only allow sound after a gesture, so the context is built on first use. */
function audio(): AudioContext | null {
  if (muted.value) return null
  if (!context) {
    if (typeof AudioContext === 'undefined') return null
    context = new AudioContext()
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.ratio.value = 10
    limiter.attack.value = 0.002
    // The limiter makes up its own gain, so the last word on loudness comes after it.
    const out = context.createGain()
    out.gain.value = 0.5
    limiter.connect(out).connect(context.destination)

    // Gentle overdrive on everything, so it sounds pushed through speakers the size of trucks.
    const drive = context.createWaveShaper()
    drive.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.6) / Math.tanh(1.6))
    drive.connect(limiter)
    master = context.createGain()
    master.gain.value = LEVEL
    master.connect(drive)

    const bowl = context.createConvolver()
    bowl.buffer = stadium(context)
    wet = context.createGain()
    wet.gain.value = 0.8
    wet.connect(bowl).connect(master)
    noise = pink(context)
  }
  if (context.state === 'suspended') void context.resume().catch(() => {})
  return context
}

export function toggleMuted() {
  muted.value = !muted.value
  try {
    localStorage.setItem(MUTE_KEY, muted.value ? '1' : '0')
  } catch {
    // Storage is blocked; the choice lasts as long as the tab does.
  }
  if (context) master.gain.setTargetAtTime(muted.value ? 0 : LEVEL, context.currentTime, 0.02)
  if (!muted.value) sfx.select()
}

/* ---------- instruments ---------- */

interface Shape {
  at?: number
  dur?: number
  gain?: number
  attack?: number
  /** How long it stays at full before it starts to fade. */
  hold?: number
  /** Share sent out into the stadium. */
  echo?: number
}

/** No two impacts are quite the same, which is what keeps the hundredth one bearable. */
const drift = () => 0.96 + Math.random() * 0.08

/** A volume envelope, wired to the desk. */
function fader(ctx: AudioContext, start: number, { dur = 0.2, gain = 0.2, attack = 0.004, hold = 0, echo = 0 }: Shape): GainNode {
  const amp = ctx.createGain()
  amp.gain.setValueAtTime(0.0001, start)
  const full = start + Math.min(attack, dur * 0.95)
  amp.gain.exponentialRampToValueAtTime(gain, full)
  if (hold) amp.gain.setValueAtTime(gain, Math.min(full + hold, start + dur * 0.97))
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  amp.connect(master)
  if (echo) {
    const send = ctx.createGain()
    send.gain.value = echo
    amp.connect(send).connect(wet)
  }
  return amp
}

/** A plain sine. Only for things that really do sound like one: monitors, organs, test tones. */
function sine({ f, to, ...shape }: Shape & { f: number; to?: number }) {
  const ctx = audio()
  if (!ctx) return
  const start = ctx.currentTime + (shape.at ?? 0)
  const end = start + (shape.dur ?? 0.2)
  const osc = ctx.createOscillator()
  osc.frequency.setValueAtTime(f, start)
  if (to) osc.frequency.exponentialRampToValueAtTime(to, end)
  osc.connect(fader(ctx, start, shape))
  osc.start(start)
  osc.stop(end + 0.05)
}

/** Weight. Falls fast and lands low, like a kick drum or a very large door. */
function thud({ f = 130, to = 40, ...shape }: Shape & { f?: number; to?: number }) {
  const ctx = audio()
  if (!ctx) return
  const start = ctx.currentTime + (shape.at ?? 0)
  const dur = shape.dur ?? 0.2
  const osc = ctx.createOscillator()
  const pitch = drift()
  osc.frequency.setValueAtTime(f * pitch, start)
  osc.frequency.exponentialRampToValueAtTime(to * pitch, start + dur * 0.45)
  osc.connect(fader(ctx, start, { ...shape, dur }))
  osc.start(start)
  osc.stop(start + dur + 0.05)
  // Laptops and phones have no bass at all. The knock on the front is what they get to play.
  hiss({ from: f * 7, to: f * 3, at: shape.at, dur: Math.min(0.09, dur), gain: (shape.gain ?? 0.2) * 0.45, q: 0.8, echo: shape.echo })
}

interface Synth extends Shape {
  notes: number[]
  /** Glide every note by this factor. */
  glide?: number
  /** The filter opens or closes from one to the other. */
  cutoff?: number
  sweep?: number
  q?: number
  voices?: number
  /** How far apart the voices drift, in cents. */
  spread?: number
}

/** The electric half of the show: stacks of detuned saws behind a moving filter. */
function synth({ notes, glide, cutoff = 1800, sweep = 260, q = 1.5, voices = 3, spread = 18, ...shape }: Synth) {
  const ctx = audio()
  if (!ctx) return
  const start = ctx.currentTime + (shape.at ?? 0)
  const end = start + (shape.dur ?? 0.2)
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = q
  filter.frequency.setValueAtTime(cutoff, start)
  filter.frequency.exponentialRampToValueAtTime(sweep, end)
  filter.connect(fader(ctx, start, { ...shape, gain: (shape.gain ?? 0.2) / Math.sqrt(voices) }))
  for (const f of notes) {
    for (let v = 0; v < voices; v++) {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.detune.value = voices > 1 ? ((v / (voices - 1)) * 2 - 1) * spread : 0
      osc.frequency.setValueAtTime(f, start)
      if (glide) osc.frequency.exponentialRampToValueAtTime(f * glide, end)
      osc.connect(filter)
      osc.start(start)
      osc.stop(end + 0.05)
    }
  }
}

/** Air, steam, static and debris. */
function hiss({ from, to, q = 1, ...shape }: Shape & { from: number; to: number; q?: number }) {
  const ctx = audio()
  if (!ctx) return
  const start = ctx.currentTime + (shape.at ?? 0)
  const end = start + (shape.dur ?? 0.2)
  const source = ctx.createBufferSource()
  source.buffer = noise
  source.loop = true
  const filter = ctx.createBiquadFilter()
  const pitch = drift()
  filter.type = 'bandpass'
  filter.Q.value = q
  filter.frequency.setValueAtTime(from * pitch, start)
  filter.frequency.exponentialRampToValueAtTime(to * pitch, end)
  source.connect(filter).connect(fader(ctx, start, shape))
  source.start(start, Math.random() * 2.5)
  source.stop(end + 0.05)
}

/** Struck steel. The overtones do not line up, which is what makes it metal and not a bell tone. */
function metal({ f, ...shape }: Shape & { f: number }) {
  const gain = shape.gain ?? 0.1
  const dur = shape.dur ?? 0.3
  ;[1, 2.76, 5.4, 8.93].forEach((ratio, i) => sine({ ...shape, f: f * ratio, dur: dur / (1 + i * 0.6), gain: gain / (1 + i * 0.7) }))
}

/**
 * Thousands of people. Noise through the shapes a throat makes, wandering a little, wide across
 * the stands. `turn` below 1 is a groan, above 1 a roar going up.
 */
function crowd({ at = 0, dur = 1.5, gain = 0.3, attack = 0.2, turn = 1 }: Omit<Shape, 'echo'> & { turn?: number }) {
  const ctx = audio()
  if (!ctx) return
  const start = ctx.currentTime + at
  const end = start + dur
  for (const side of [-1, 1]) {
    const amp = fader(ctx, start, { dur, gain: gain * 2.2, attack, hold: (dur - attack) * 0.4, echo: 0.5 })
    const seats = ctx.createStereoPanner()
    seats.pan.value = side * 0.7
    // The fader is already on the desk; the seats go in front of it.
    seats.connect(amp)
    for (const [f, level] of [[520, 1], [1080, 0.62], [2500, 0.26]]) {
      const source = ctx.createBufferSource()
      source.buffer = noise
      source.loop = true
      source.playbackRate.value = 0.85 + Math.random() * 0.3
      const throat = ctx.createBiquadFilter()
      throat.type = 'bandpass'
      throat.Q.value = 1.6
      throat.frequency.setValueAtTime(f, start)
      throat.frequency.exponentialRampToValueAtTime(f * turn, end)
      const surge = ctx.createGain()
      surge.gain.setValueAtTime(level, start)
      for (let t = start + 0.12; t < end; t += 0.12) surge.gain.linearRampToValueAtTime(level * (0.65 + Math.random() * 0.6), t)
      source.connect(throat).connect(surge).connect(seats)
      source.start(start, Math.random() * 2.5)
      source.stop(end + 0.05)
    }
  }
}

/** A choir with no people in it: saws through the resonances of an open mouth. */
function choir({ notes, ...shape }: Shape & { notes: number[] }) {
  const ctx = audio()
  if (!ctx) return
  const start = ctx.currentTime + (shape.at ?? 0)
  const end = start + (shape.dur ?? 1)
  const amp = fader(ctx, start, shape)
  const throats = [[680, 1, 5], [1120, 0.6, 7], [2700, 0.22, 9]].map(([f, level, q]) => {
    const throat = ctx.createBiquadFilter()
    throat.type = 'bandpass'
    throat.frequency.value = f
    throat.Q.value = q
    const mix = ctx.createGain()
    mix.gain.value = level
    throat.connect(mix).connect(amp)
    return throat
  })
  for (const f of notes) {
    for (const cents of [-13, 0, 11]) {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.value = f
      osc.detune.value = cents
      // The slow waver of people holding a note, except it is perfectly regular.
      const waver = ctx.createOscillator()
      waver.frequency.value = 4.6 + cents * 0.02
      const depth = ctx.createGain()
      depth.gain.value = 9
      waver.connect(depth).connect(osc.detune)
      throats.forEach((throat) => osc.connect(throat))
      for (const o of [osc, waver]) {
        o.start(start)
        o.stop(end + 0.05)
      }
    }
  }
}

/** The one they sound when somebody scores. */
function horn({ at = 0, dur = 1.5, gain = 0.3 }: Shape) {
  synth({ notes: [116.5, 146.8, 174.6, 233.1], at, dur, gain: gain * 0.5, attack: 0.07, hold: dur * 0.6, cutoff: 1100, sweep: 1700, q: 2, voices: 3, spread: 9, echo: 0.6 })
}

const stomp = (at: number, gain = 0.6) => {
  thud({ f: 95, to: 42, at, dur: 0.28, gain, echo: 0.3 })
  hiss({ from: 420, to: 120, at, dur: 0.12, gain: gain * 0.35, echo: 0.4 })
}

const clap = (at: number, gain = 0.4) =>
  [0, 0.011, 0.024].forEach((late, i) => hiss({ from: 1500, to: 1000, at: at + late, dur: i === 2 ? 0.16 : 0.02, gain, q: 1.1, echo: 0.6 }))

const heartbeat = (at: number, gain = 0.6) => {
  thud({ f: 68, to: 40, at, dur: 0.16, gain })
  thud({ f: 58, to: 36, at: at + 0.15, dur: 0.2, gain: gain * 0.75 })
}

/* ---------- the show, mostly in D minor ---------- */

export const sfx = {
  tap() {
    hiss({ from: 2600, to: 1700, dur: 0.03, gain: 0.16, q: 2 })
    thud({ f: 170, to: 80, dur: 0.05, gain: 0.16 })
  },
  select() {
    hiss({ from: 3000, to: 1500, dur: 0.035, gain: 0.26, q: 1.6 })
    thud({ f: 150, to: 62, dur: 0.09, gain: 0.17 })
    synth({ notes: [73.4, 146.8], dur: 0.14, gain: 0.1, cutoff: 1400, sweep: 170, voices: 2 })
  },
  /** The arena buzzer. */
  deny() {
    synth({ notes: [185, 196], dur: 0.14, gain: 0.1, cutoff: 1100, sweep: 800, spread: 30, echo: 0.2 })
    synth({ notes: [164.8, 174.6], at: 0.18, dur: 0.3, gain: 0.11, cutoff: 1100, sweep: 500, spread: 30, echo: 0.3 })
  },
  open() {
    hiss({ from: 300, to: 3600, dur: 0.28, gain: 0.2, q: 0.9, attack: 0.05, echo: 0.3 })
    synth({ notes: [73.4], glide: 1.5, dur: 0.3, gain: 0.14, cutoff: 200, sweep: 1300, attack: 0.08 })
  },
  close() {
    hiss({ from: 2800, to: 240, dur: 0.2, gain: 0.17, q: 0.9 })
    thud({ f: 120, to: 52, at: 0.1, dur: 0.14, gain: 0.2 })
  },

  /** The build-up: a turbine under the floor. Only a gold one gets the stands on their feet. */
  charge(seconds: number, rarity = 3) {
    synth({ notes: [36.7, 73.4], glide: 1.5, dur: seconds, gain: 0.23, cutoff: 90, sweep: rarity === 5 ? 1700 : 1200, q: 2, spread: 16, attack: seconds * 0.8 })
    hiss({ from: 200, to: 2600, dur: seconds, gain: 0.08, q: 0.9, attack: seconds * 0.9 })
    ;[0, 0.36, 0.64, 0.84].forEach((share, i) => thud({ f: 80, to: 42, at: share * seconds, dur: 0.18, gain: 0.14 + i * 0.04 }))
    if (rarity === 5) crowd({ dur: seconds, gain: 0.1, attack: seconds * 0.9, turn: 1.2 })
  },
  tick: (step: number) => hiss({ from: 1500 + step * 70, to: 1200 + step * 60, dur: 0.018, gain: 0.2, q: 3 }),
  /** A die settling: a clamp closing. */
  lock(index: number) {
    thud({ f: 125 + index * 8, to: 52, dur: 0.12, gain: 0.3 })
    metal({ f: 290 * 1.06 ** index, dur: 0.16, gain: 0.03, echo: 0.12 })
  },
  impact() {
    thud({ f: 115, to: 34, dur: 0.55, gain: 0.52, echo: 0.12 })
    hiss({ from: 1700, to: 110, dur: 0.35, gain: 0.22, q: 0.6, echo: 0.15 })
  },
  /** The fake-out breaking. */
  upgrade(rarity: number) {
    const notes = rarity === 5 ? [146.8, 293.7, 349.2, 440] : [110, 220, 261.6, 329.6]
    hiss({ from: 700, to: 5200, dur: 0.24, gain: 0.13, q: 0.7, echo: 0.2 })
    thud({ f: 130, to: 40, dur: 0.35, gain: 0.35 })
    synth({ notes, dur: 0.75, gain: 0.055, cutoff: 500, sweep: 3200, voices: 4, spread: 18, echo: 0.25 })
    if (rarity === 5) crowd({ dur: 1.1, gain: 0.12, attack: 0.15, turn: 1.2 })
  },
  deal: (index: number) => hiss({ from: 900, to: 2900, at: index * 0.08, dur: 0.08, gain: 0.14, q: 1.3 }),
  /** Plain for a 3★, a chord for a 4★, and for a 5★ a breath held before the splash. */
  flip(rarity: number) {
    hiss({ from: 480, to: 2900, dur: 0.12, gain: 0.16, q: 1.2, attack: 0.04 })
    thud({ f: 125, to: 50, at: 0.06, dur: 0.13, gain: 0.27 })
    if (rarity === 3) synth({ notes: [73.4, 146.8], at: 0.07, dur: 0.24, gain: 0.08, cutoff: 1300, sweep: 170 })
    if (rarity === 4) synth({ notes: [73.4, 146.8, 220, 329.6], at: 0.07, dur: 0.75, gain: 0.12, cutoff: 3000, sweep: 280, voices: 4, echo: 0.2 })
    if (rarity === 5) crowd({ at: 0.05, dur: 0.7, gain: 0.12, attack: 0.55, turn: 1.4 })
  },
  /** The one moment everybody is supposed to look up. */
  fiveStar() {
    thud({ f: 125, to: 29, dur: 1, gain: 0.8, echo: 0.25 })
    hiss({ from: 2400, to: 90, dur: 0.6, gain: 0.26, q: 0.5, echo: 0.35 })
    horn({ at: 0.12, dur: 1.1, gain: 0.3 })
    synth({ notes: [73.4, 146.8, 220, 293.7, 349.2, 440], at: 0.08, dur: 2, gain: 0.065, cutoff: 500, sweep: 4600, voices: 4, spread: 20, attack: 0.03, echo: 0.35 })
    crowd({ at: 0.1, dur: 2.6, gain: 0.24, attack: 0.25, turn: 1.12 })
  },
  scan(seconds: number) {
    synth({ notes: [110, 164.8], dur: seconds, gain: 0.08, cutoff: 180, sweep: 3400, q: 9, voices: 2, attack: seconds * 0.4, echo: 0.4 })
    hiss({ from: 900, to: 5200, dur: seconds, gain: 0.07, q: 3, attack: seconds * 0.5 })
  },

  deckDeal(index: number) {
    const start = index * 0.11
    for (let i = 0; i < 9; i++) hiss({ from: 2100 + i * 190, to: 1500 + i * 150, at: start + i * 0.055, dur: 0.028, gain: 0.17, q: 2.5 })
    thud({ f: 130, to: 45, at: start + 0.5, dur: 0.25, gain: 0.5 })
    metal({ f: 340, at: start + 0.5, dur: 0.35, gain: 0.04, echo: 0.4 })
    synth({ notes: [73.4, 146.8, 174.6, 220], at: start + 0.5, dur: 0.55, gain: 0.1, cutoff: 2600, sweep: 220, echo: 0.35 })
  },
  /** Two beats, a line, and the building losing its breath. */
  death() {
    heartbeat(0)
    heartbeat(0.62, 0.5)
    sine({ f: 880, at: 1.15, dur: 2, gain: 0.07, echo: 0.5 })
    thud({ f: 95, to: 28, at: 1.15, dur: 1.5, gain: 0.7, echo: 0.3 })
    crowd({ at: 1.2, dur: 2.4, gain: 0.34, attack: 0.15, turn: 0.55 })
  },
  revive() {
    synth({ notes: [55, 110], glide: 3, dur: 0.55, gain: 0.16, cutoff: 300, sweep: 4200, q: 5, attack: 0.4 })
    thud({ f: 150, to: 34, at: 0.56, dur: 0.5, gain: 0.95, echo: 0.3 })
    hiss({ from: 5200, to: 300, at: 0.56, dur: 0.25, gain: 0.35, q: 0.6, echo: 0.5 })
    heartbeat(1.05, 0.6)
    synth({ notes: [73.4, 146.8, 220, 293.7, 370], at: 0.58, dur: 1.5, gain: 0.08, cutoff: 500, sweep: 3800, voices: 4, echo: 0.5 })
    crowd({ at: 0.62, dur: 2.3, gain: 0.38, attack: 0.18, turn: 1.2 })
  },
  /** The announcer keying the PA: a thump, a rush of air, a breath of feedback off the far wall. */
  mic() {
    thud({ f: 190, to: 90, dur: 0.06, gain: 0.3, echo: 0.8 })
    hiss({ from: 1300, to: 800, dur: 0.12, gain: 0.18, q: 0.9, echo: 0.9 })
    sine({ f: 1175, at: 0.06, dur: 0.4, gain: 0.012, attack: 0.2, echo: 1 })
  },
  crash() {
    for (let i = 0; i < 10; i++) {
      hiss({ from: 300 + Math.random() * 5000, to: 150 + Math.random() * 2500, at: i * 0.07, dur: 0.05 + Math.random() * 0.05, gain: 0.36, q: 4 })
    }
    synth({ notes: [110, 146.8, 155.6], glide: 0.25, at: 0.12, dur: 1.1, gain: 0.2, cutoff: 4200, sweep: 140, q: 3, voices: 4, spread: 45 })
    thud({ f: 90, to: 30, at: 0.85, dur: 0.8, gain: 0.6, echo: 0.4 })
    crowd({ at: 0.35, dur: 1.7, gain: 0.26, attack: 0.15, turn: 0.6 })
  },
  synergy() {
    stomp(0)
    stomp(0.22)
    clap(0.44)
    synth({ notes: [73.4, 146.8, 220, 293.7, 349.2, 440], at: 0.66, dur: 1.7, gain: 0.09, cutoff: 700, sweep: 5000, voices: 4, echo: 0.5 })
    stomp(0.66, 0.8)
    crowd({ at: 0.68, dur: 2.4, gain: 0.36, attack: 0.15, turn: 1.15 })
  },
  fanfare() {
    const line: [f: number, at: number, dur: number][] = [
      [293.7, 0, 0.16], [293.7, 0.15, 0.16], [293.7, 0.3, 0.16], [392, 0.45, 0.46],
      [349.2, 0.9, 0.22], [392, 1.1, 0.22], [493.9, 1.3, 1.6],
    ]
    for (const [f, at, dur] of line) {
      synth({ notes: [f / 2, f, f * 1.5], at, dur, gain: 0.17, attack: 0.02, cutoff: 2600, sweep: 1500, voices: 4, spread: 14, echo: 0.35 })
      stomp(at, 0.4)
    }
    horn({ at: 1.32, dur: 1.8, gain: 0.4 })
    crowd({ at: 0.2, dur: 4.6, gain: 0.44, attack: 1.2, turn: 1.15 })
  },
  /**
   * Evensong at the end of the world. The pipes are still in there, and the hymn has not changed,
   * but the choir is synthetic, the pedals run on a motor and something large keeps time below.
   */
  organ() {
    const bars = [[131, 262, 330, 392], [110, 220, 262, 330], [87, 175, 220, 262], [98, 196, 247, 294], [131, 262, 330, 523]]
    const BAR = 1.5
    bars.forEach((notes, bar) => {
      const at = bar * BAR
      const last = bar === bars.length - 1
      const dur = last ? 4 : 1.75
      for (const f of notes) {
        ;[1, 2, 4].forEach((harmonic, i) => sine({ f: f * harmonic, at, dur, gain: 0.032 / (i + 1), attack: 0.09, echo: 0.5 }))
      }
      synth({ notes: notes.slice(1), at, dur, gain: 0.045, attack: 0.25, hold: dur * 0.3, cutoff: 350, sweep: last ? 2600 : 1300, voices: 4, spread: 15, echo: 0.4 })
      choir({ notes: notes.slice(1), at, dur, gain: 0.1, attack: 0.35, hold: dur * 0.35, echo: 0.7 })
      thud({ f: 85, to: 36, at, dur: 0.5, gain: 0.3, echo: 0.35 })
      const pulses = last ? 4 : 8
      for (let i = 0; i < pulses; i++) {
        synth({ notes: [notes[0] / 2, notes[0]], at: at + (i * BAR) / 8, dur: 0.17, gain: last ? 0.11 - i * 0.025 : 0.11, cutoff: 900, sweep: 130, q: 4, voices: 2, spread: 10 })
      }
    })
    metal({ f: 262, dur: 2.6, gain: 0.035, echo: 0.8 })
    metal({ f: 392, at: 4 * BAR, dur: 3.4, gain: 0.04, echo: 0.9 })
  },
  /** One bell, one amen, and the servers humming along. */
  blessing() {
    metal({ f: 392, dur: 1.7, gain: 0.04, echo: 0.7 })
    choir({ notes: [174.6, 220, 261.6, 349.2], dur: 0.95, gain: 0.1, attack: 0.18, hold: 0.2, echo: 0.6 })
    choir({ notes: [130.8, 196, 261.6, 329.6], at: 0.75, dur: 1.7, gain: 0.11, attack: 0.2, hold: 0.4, echo: 0.8 })
    synth({ notes: [65.4, 130.8], at: 0.75, dur: 1.6, gain: 0.09, cutoff: 160, sweep: 900, attack: 0.3, voices: 3, spread: 14, echo: 0.3 })
  },
  gallop() {
    for (let i = 0; i < 26; i++) {
      const at = i * 0.115 + (i % 3) * 0.018
      const swell = Math.sin((i / 26) * Math.PI)
      thud({ f: 105 + (i % 4) * 12, to: 42, at, dur: 0.12, gain: 0.05 + swell * 0.5 })
      hiss({ from: 500, to: 160, at, dur: 0.06, gain: 0.04 + swell * 0.22 })
    }
    crowd({ dur: 3.6, gain: 0.36, attack: 1.7, turn: 1.1 })
  },
  /** The tone a dead channel makes. */
  offAir() {
    sine({ f: 1000, dur: 1.6, gain: 0.07, attack: 0.01 })
    synth({ notes: [60], dur: 1.6, gain: 0.08, cutoff: 260, sweep: 240, voices: 2, spread: 6 })
  },
  register() {
    hiss({ from: 1800, to: 900, dur: 0.05, gain: 0.3, q: 1.5 })
    metal({ f: 620, at: 0.07, dur: 0.7, gain: 0.08, echo: 0.3 })
    metal({ f: 830, at: 0.15, dur: 1, gain: 0.07, echo: 0.4 })
  },
  whisper() {
    hiss({ from: 900, to: 260, dur: 2.6, gain: 0.12, q: 5, attack: 1.2, echo: 0.9 })
    crowd({ dur: 2.8, gain: 0.09, attack: 1.4, turn: 0.75 })
  },
  key() {
    hiss({ from: 2900 + Math.random() * 900, to: 2000, dur: 0.014, gain: 0.2, q: 2 })
    thud({ f: 230, to: 120, dur: 0.025, gain: 0.1 })
  },
  turn: () => synth({ notes: [82.4, 164.8], glide: 1.35, dur: 0.11, gain: 0.14, cutoff: 700, sweep: 2600, voices: 2 }),
}
