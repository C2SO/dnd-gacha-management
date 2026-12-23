import { ref } from 'vue'

/**
 * Every sound in the show, synthesized on the spot. No audio files means nothing to download,
 * nothing to license, and nothing to fall out of sync with the repo.
 *
 * House rules, all learned the hard way:
 * - No bare square or triangle waves. They sound like a handheld console.
 * - No sustained noise. Synthetic crowds, steam and static all come out as the same rush of air.
 *   Noise is for clicks and card flicks, a few hundredths of a second long and with no echo.
 * - Loudness is earned. People talk over this for hours, so an ordinary draw stays quiet.
 * - Anything that can be tapped over and over plays on a channel, where the new one replaces the
 *   old one instead of piling on top.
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
/** Where instruments plug in: straight to the desk, or into whichever channel is being played. */
let dry: AudioNode
let send: AudioNode

const LEVEL = 0.5

/** A large dark hall. The tail loses its highs almost at once, so it blooms instead of hissing. */
function hall(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 2.6)
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel)
    let [a, b] = [0, 0]
    for (let i = 0; i < length; i++) {
      const age = i / length
      const dark = 0.86 + age * 0.12
      a = a * dark + (Math.random() * 2 - 1) * (1 - dark)
      b = b * dark + a * (1 - dark)
      // Fades in over the first moments, so there is no slap to turn into a flutter.
      data[i] = b * Math.min(1, i / (ctx.sampleRate * 0.03)) * (1 - age) ** 3 * 9
    }
  }
  return impulse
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
    limiter.connect(context.destination)
    master = context.createGain()
    master.gain.value = LEVEL
    master.connect(limiter)

    const room = context.createConvolver()
    room.buffer = hall(context)
    wet = context.createGain()
    wet.gain.value = 0.7
    wet.connect(room).connect(master)
    dry = master
    send = wet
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

/* ---------- channels ---------- */

type Channel = 'music' | 'prayer' | 'moment' | 'build' | 'buzzer' | 'booth'
const onAir = new Map<Channel, GainNode[]>()

/** Fades out whatever a channel is playing. */
export function hush(channel: Channel, seconds = 0.12) {
  const faders = onAir.get(channel)
  if (!faders || !context) return
  onAir.delete(channel)
  for (const { gain } of faders) {
    gain.setValueAtTime(1, context.currentTime)
    gain.linearRampToValueAtTime(0, context.currentTime + seconds)
  }
  setTimeout(() => faders.forEach((fader) => fader.disconnect()), seconds * 1000 + 100)
}

/** Plays something on a channel of its own, replacing what was there. */
function solo(channel: Channel, play: () => void) {
  const ctx = audio()
  if (!ctx) return
  hush(channel)
  const faders = [ctx.createGain(), ctx.createGain()]
  faders[0].connect(master)
  faders[1].connect(wet)
  onAir.set(channel, faders)
  ;[dry, send] = faders
  play()
  ;[dry, send] = [master, wet]
}

/* ---------- instruments ---------- */

interface Shape {
  at?: number
  dur?: number
  gain?: number
  attack?: number
  /** How long it stays at full before it starts to fade. */
  hold?: number
  /** Share sent out into the hall. */
  echo?: number
}

/** No two impacts are quite the same, which is what keeps the hundredth one bearable. */
const drift = () => 0.97 + Math.random() * 0.06

/** A volume envelope, wired to wherever we are plugged in. */
function fader(ctx: AudioContext, start: number, { dur = 0.2, gain = 0.2, attack = 0.004, hold = 0, echo = 0 }: Shape): GainNode {
  const amp = ctx.createGain()
  const full = start + Math.min(attack, dur * 0.95)
  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.exponentialRampToValueAtTime(gain, full)
  if (hold) amp.gain.setValueAtTime(gain, Math.min(full + hold, start + dur * 0.97))
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  amp.connect(dry)
  if (echo) {
    const share = ctx.createGain()
    share.gain.value = echo
    amp.connect(share).connect(send)
  }
  return amp
}

/** The purest thing here: pipes, monitors, test tones, and the insides of everything below. */
function sine({ f, to, bend = 1, ...shape }: Shape & { f: number; to?: number; bend?: number }) {
  const ctx = audio()
  if (!ctx) return
  const start = ctx.currentTime + (shape.at ?? 0)
  const dur = shape.dur ?? 0.2
  const osc = ctx.createOscillator()
  osc.frequency.setValueAtTime(f, start)
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + dur * bend)
  osc.connect(fader(ctx, start, shape))
  osc.start(start)
  osc.stop(start + dur + 0.05)
}

/** Weight: a drop into the floor, and a knock on top for speakers that have no floor. */
function thud({ f = 130, to = 40, ...shape }: Shape & { f?: number; to?: number }) {
  const pitch = drift()
  sine({ ...shape, f: f * pitch, to: to * pitch, bend: 0.45 })
  sine({ f: f * pitch * 3.4, to: f * pitch * 1.5, at: shape.at, dur: 0.05, gain: (shape.gain ?? 0.2) * 0.3 })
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
function synth({ notes, glide, cutoff = 1800, sweep = 260, q = 0.8, voices = 3, spread = 12, ...shape }: Synth) {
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

/** Glass and light. The high partials die first, so it glows rather than clangs. */
function bell({ f, ...shape }: Shape & { f: number }) {
  const gain = shape.gain ?? 0.08
  const dur = shape.dur ?? 1.4
  ;[[1, 1, 1], [2, 0.45, 0.6], [3.01, 0.2, 0.35], [4.2, 0.08, 0.18]].forEach(([ratio, level, life]) =>
    sine({ ...shape, f: f * ratio, dur: dur * life, gain: gain * level }),
  )
}

/** A click or a flick of card. Short on purpose; see the house rules. */
function flick({ f, at = 0, dur = 0.03, gain = 0.15 }: { f: number; at?: number; dur?: number; gain?: number }) {
  const ctx = audio()
  if (!ctx) return
  const start = ctx.currentTime + at
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 1.4
  filter.frequency.value = f * drift()
  const amp = ctx.createGain()
  amp.gain.value = gain
  source.connect(filter).connect(amp).connect(dry)
  source.start(start)
}

const heartbeat = (at: number, gain = 0.5) => {
  thud({ f: 68, to: 40, at, dur: 0.16, gain })
  thud({ f: 58, to: 36, at: at + 0.15, dur: 0.2, gain: gain * 0.75 })
}

/** The notes prayers walk through. They sit inside every chord of the hymn, so any order works. */
const PRAYER_NOTES = [523.3, 587.3, 659.3, 784, 880, 784, 659.3, 587.3]
let prayers = 0
let lastPrayer = -Infinity

/* ---------- the show, mostly in D minor ---------- */

export const sfx = {
  tap() {
    flick({ f: 2300, dur: 0.02, gain: 0.3 })
    thud({ f: 170, to: 80, dur: 0.05, gain: 0.14 })
  },
  select() {
    flick({ f: 2300, dur: 0.02, gain: 0.3 })
    thud({ f: 150, to: 62, dur: 0.09, gain: 0.26 })
    synth({ notes: [73.4, 146.8], dur: 0.14, gain: 0.13, cutoff: 1300, sweep: 170, voices: 2 })
  },
  /** The arena buzzer. */
  deny: () =>
    solo('buzzer', () => {
      synth({ notes: [185, 196], dur: 0.12, gain: 0.13, cutoff: 1000, sweep: 700, spread: 20 })
      synth({ notes: [164.8, 174.6], at: 0.16, dur: 0.24, gain: 0.14, cutoff: 1000, sweep: 400, spread: 20 })
    }),
  open: () => synth({ notes: [73.4, 110], glide: 1.5, dur: 0.24, gain: 0.17, cutoff: 200, sweep: 1500, attack: 0.08 }),
  close: () => synth({ notes: [110, 164.8], glide: 0.67, dur: 0.2, gain: 0.15, cutoff: 1300, sweep: 160, attack: 0.01 }),

  /** The build-up: a turbine under the floor. It sounds the same whatever is coming. */
  charge: (seconds: number) =>
    solo('build', () => {
      synth({ notes: [36.7, 73.4], glide: 1.6, dur: seconds, gain: 0.23, cutoff: 90, sweep: 1300, q: 2, attack: seconds * 0.8 })
      ;[0, 0.3, 0.54, 0.73, 0.87].forEach((share, i) => thud({ f: 80, to: 42, at: share * seconds, dur: 0.18, gain: 0.12 + i * 0.03 }))
    }),
  /** The lights are out. Heartbeats, evenly spread, and nothing else. */
  hold: (seconds: number, hearts = 2) =>
    solo('build', () => {
      for (let i = 0; i < hearts; i++) heartbeat(0.1 + (i * (seconds - 0.2)) / hearts, 0.24 + i * 0.02)
    }),
  /** The turbine losing its nerve. */
  rewind: (seconds: number) =>
    solo('build', () => synth({ notes: [73.4, 110], glide: 0.45, dur: seconds, gain: 0.15, cutoff: 1100, sweep: 130, attack: 0.02 })),
  /** All of that for nothing. */
  letdown: () =>
    solo('build', () => {
      synth({ notes: [146.8, 174.6], glide: 0.84, dur: 0.34, gain: 0.08, cutoff: 900, sweep: 400 })
      synth({ notes: [110, 130.8], glide: 0.6, at: 0.3, dur: 0.6, gain: 0.09, cutoff: 800, sweep: 130 })
    }),
  /** A card that will not lie still. Named for the color it is bluffing with, not for what it is. */
  tease: (rarity: number) =>
    solo('build', () => {
      if (rarity <= 3) return thud({ f: 105, to: 58, dur: 0.1, gain: 0.12 })
      const gold = rarity === 5
      synth({ notes: gold ? [146.8, 220, 293.7] : [110, 164.8], glide: 1.12, dur: gold ? 1 : 0.8, gain: gold ? 0.09 : 0.08, attack: gold ? 0.9 : 0.6, cutoff: 200, sweep: gold ? 2200 : 1200 })
      ;(gold ? [0, 0.3, 0.55, 0.76, 0.92] : [0, 0.36]).forEach((at) => thud({ f: 92, to: 50, at, dur: 0.12, gain: 0.16 }))
    }),
  tick: (step: number) => flick({ f: 1400 + step * 60, dur: 0.014, gain: 0.11 }),
  /** A die settling: a clamp closing. */
  lock(index: number) {
    thud({ f: 125 + index * 8, to: 52, dur: 0.12, gain: 0.28 })
    bell({ f: 293.7 * 1.06 ** index, dur: 0.22, gain: 0.04 })
  },
  impact: () => thud({ f: 115, to: 34, dur: 0.5, gain: 0.46, echo: 0.1 }),
  /** The fake-out breaking. */
  upgrade(rarity: number) {
    thud({ f: 130, to: 40, dur: 0.35, gain: 0.55 })
    synth({ notes: rarity === 5 ? [146.8, 293.7, 349.2, 440] : [110, 220, 261.6, 329.6], dur: 0.75, gain: 0.1, cutoff: 500, sweep: 2600, voices: 4, echo: 0.25 })
  },
  deal: (index: number) => flick({ f: 1900, at: index * 0.08, dur: 0.045, gain: 0.16 }),
  /** Plain for a 3★ and a chord for a 4★. A 5★ stays quiet, because the splash is right behind it. */
  flip(rarity: number) {
    flick({ f: 1500, dur: 0.05, gain: 0.18 })
    thud({ f: 125, to: 50, at: 0.05, dur: 0.13, gain: 0.26 })
    if (rarity === 3) synth({ notes: [73.4, 146.8], at: 0.06, dur: 0.24, gain: 0.1, cutoff: 1300, sweep: 170 })
    if (rarity === 4) synth({ notes: [73.4, 146.8, 220, 329.6], at: 0.06, dur: 0.75, gain: 0.13, cutoff: 2400, sweep: 280, voices: 4, echo: 0.2 })
  },
  /** A deep drop, a warm chord opening up, and three lights coming on above it. */
  fiveStar: () =>
    solo('moment', () => {
      sine({ f: 98, to: 36.7, dur: 1.1, gain: 0.42, bend: 0.4 })
      synth({ notes: [73.4, 146.8, 220], dur: 2.1, gain: 0.13, attack: 0.05, hold: 0.3, cutoff: 350, sweep: 1500, echo: 0.3 })
      synth({ notes: [293.7, 349.2, 440], at: 0.16, dur: 1.9, gain: 0.07, attack: 0.18, hold: 0.3, cutoff: 500, sweep: 1900, echo: 0.4 })
      ;[587.3, 880, 1174.7].forEach((f, i) => bell({ f, at: 0.22 + i * 0.13, dur: 1.5, gain: 0.075 - i * 0.013, echo: 0.5 }))
    }),
  scan: (seconds: number) => synth({ notes: [110, 164.8], dur: seconds, gain: 0.12, cutoff: 180, sweep: 2400, q: 4, voices: 2, attack: seconds * 0.4, echo: 0.2 }),

  deckDeal(index: number) {
    const start = index * 0.11
    for (let i = 0; i < 9; i++) flick({ f: 1600 + i * 110, at: start + i * 0.055, dur: 0.02, gain: 0.26 })
    thud({ f: 130, to: 45, at: start + 0.5, dur: 0.22, gain: 0.5 })
    synth({ notes: [73.4, 146.8, 174.6, 220], at: start + 0.5, dur: 0.5, gain: 0.13, cutoff: 2000, sweep: 220, echo: 0.2 })
  },
  /** Two beats and a line. */
  death() {
    heartbeat(0)
    heartbeat(0.62, 0.36)
    sine({ f: 880, at: 1.15, dur: 2, gain: 0.05, attack: 0.02, hold: 0.8, echo: 0.3 })
    sine({ f: 82, to: 32, at: 1.15, dur: 1.6, gain: 0.5, bend: 0.6 })
    synth({ notes: [146.8, 174.6], glide: 0.75, at: 1.15, dur: 1.8, gain: 0.08, cutoff: 900, sweep: 150, echo: 0.3 })
  },
  revive() {
    synth({ notes: [55, 110], glide: 3, dur: 0.55, gain: 0.2, cutoff: 300, sweep: 2600, attack: 0.4 })
    thud({ f: 150, to: 34, at: 0.56, dur: 0.45, gain: 0.75, echo: 0.15 })
    heartbeat(1.05, 0.45)
    synth({ notes: [146.8, 220, 293.7, 370], at: 0.6, dur: 1.4, gain: 0.1, attack: 0.08, cutoff: 500, sweep: 2200, voices: 4, echo: 0.35 })
  },
  /** The announcer leaning into the PA. */
  mic: () =>
    solo('booth', () => {
      thud({ f: 190, to: 95, dur: 0.07, gain: 0.3 })
      bell({ f: 220, at: 0.04, dur: 0.5, gain: 0.05, echo: 0.4 })
    }),
  /** Somebody trips over the plug: the whole show winds down like a tape, and lands. */
  crash: () =>
    solo('moment', () => {
      synth({ notes: [146.8, 220, 293.7], glide: 0.2, dur: 0.85, gain: 0.13, attack: 0.01, hold: 0.25, cutoff: 1700, sweep: 140 })
      thud({ f: 88, to: 36, at: 0.8, dur: 0.4, gain: 0.36 })
      thud({ f: 74, to: 34, at: 0.97, dur: 0.25, gain: 0.17 })
    }),
  synergy: () =>
    solo('moment', () => {
      thud({ f: 100, to: 44, dur: 0.22, gain: 0.5 })
      thud({ f: 100, to: 44, at: 0.2, dur: 0.22, gain: 0.5 })
      synth({ notes: [73.4, 146.8, 220, 293.7, 349.2], at: 0.42, dur: 1.5, gain: 0.12, attack: 0.02, cutoff: 600, sweep: 2600, voices: 4, echo: 0.35 })
      ;[440, 587.3, 698.5].forEach((f, i) => bell({ f, at: 0.5 + i * 0.1, dur: 1.1, gain: 0.05, echo: 0.4 }))
    }),
  fanfare: () =>
    solo('moment', () => {
      const line: [f: number, at: number, dur: number][] = [
        [293.7, 0, 0.16], [293.7, 0.15, 0.16], [293.7, 0.3, 0.16], [392, 0.45, 0.46],
        [349.2, 0.9, 0.22], [392, 1.1, 0.22], [493.9, 1.3, 1.8],
      ]
      for (const [f, at, dur] of line) {
        synth({ notes: [f / 2, f, f * 1.5], at, dur, gain: 0.17, attack: 0.02, hold: dur * 0.3, cutoff: 1900, sweep: 1100, voices: 4, echo: 0.25 })
        thud({ f: 98, to: 49, at, dur: 0.2, gain: 0.3 })
      }
      ;[784, 987.8, 1174.7, 1568].forEach((f, i) => bell({ f, at: 1.45 + i * 0.12, dur: 1.4, gain: 0.045, echo: 0.5 }))
    }),
  /**
   * Evensong at the end of the world. A pipe organ, note for note the old hymn, with a synthetic
   * pad breathing behind it and glass bells answering from up in the rafters. Nothing pulses.
   */
  organ: () =>
    solo('music', () => {
      const BAR = 1.5
      const bars = [[131, 262, 330, 392], [110, 220, 262, 330], [87, 175, 220, 262], [98, 196, 247, 294], [131, 262, 330, 523]]
      bars.forEach((notes, bar) => {
        const last = bar === bars.length - 1
        const at = bar * BAR
        const dur = last ? 4.2 : 1.9
        for (const f of notes) {
          ;[1, 2, 3, 4].forEach((pipe, i) =>
            sine({ f: f * pipe, at, dur, gain: [0.048, 0.022, 0.009, 0.007][i], attack: 0.12, hold: dur * 0.45, echo: 0.35 }),
          )
        }
        synth({ notes: notes.slice(1), at, dur, gain: 0.03, attack: 0.5, hold: dur * 0.25, cutoff: 300, sweep: last ? 1500 : 900, spread: 5, echo: 0.35 })
        // Two notes from the chord, an octave or two up, falling between the changes.
        bell({ f: notes[2] * 4, at: at + 0.5, dur: 1.3, gain: 0.022, echo: 0.6 })
        bell({ f: notes[3] * 2, at: at + 1, dur: 1.3, gain: 0.026, echo: 0.6 })
      })
    }),
  /** One hit per name, climbing. Once they come too fast to count it becomes a single rising note. */
  rollCall: (cues: number[] = [0, 0.38, 0.76, 1.14, 1.46, 1.74]) =>
    solo('music', () => {
      const NOTES = [73.4, 87.3, 98, 110, 130.8, 146.8]
      const counted = cues.filter((at, i) => i === 0 || at - cues[i - 1] > 0.075)
      counted.forEach((at, i) => {
        thud({ f: 120, to: 48, at, dur: 0.16, gain: 0.3 })
        const root = NOTES[Math.min(NOTES.length - 1, Math.floor(i / 2))]
        synth({ notes: [root, root * 1.5, root * 2], at, dur: 0.24, gain: 0.1, cutoff: 1700, sweep: 260 })
      })
      const rush = counted.at(-1) ?? 0
      const end = cues.at(-1) ?? 0
      if (end - rush > 0.3) synth({ notes: [146.8, 220], glide: 2, at: rush, dur: end - rush + 0.2, gain: 0.12, attack: (end - rush) * 0.9, cutoff: 300, sweep: 2600 })
    }),
  /** All of them at once. */
  everyone: () =>
    solo('music', () => {
      sine({ f: 98, to: 36.7, dur: 1.2, gain: 0.45, bend: 0.4 })
      synth({ notes: [73.4, 146.8, 220, 293.7, 370, 440], dur: 2.6, gain: 0.12, attack: 0.02, hold: 0.6, cutoff: 700, sweep: 2400, voices: 4, echo: 0.35 })
      ;[587.3, 740, 880, 1174.7].forEach((f, i) => bell({ f, at: 0.18 + i * 0.1, dur: 1.6, gain: 0.06 - i * 0.008, echo: 0.5 }))
    }),
  /**
   * A single bell, and an amen if nobody is in a hurry. Praying quickly walks up and down a scale
   * instead, one note at a time.
   */
  blessing() {
    const ctx = audio()
    if (!ctx || ctx.currentTime - lastPrayer < 0.07) return
    const hurried = ctx.currentTime - lastPrayer < 1.6
    lastPrayer = ctx.currentTime
    prayers = hurried ? prayers + 1 : 0
    solo('prayer', () => {
      bell({ f: PRAYER_NOTES[prayers % PRAYER_NOTES.length], dur: hurried ? 0.9 : 1.6, gain: 0.09, echo: 0.4 })
      if (hurried) return
      synth({ notes: [174.6, 220, 261.6], at: 0.1, dur: 0.95, gain: 0.07, attack: 0.25, cutoff: 500, sweep: 900, spread: 5, echo: 0.4 })
      synth({ notes: [130.8, 196, 261.6, 329.6], at: 0.8, dur: 1.5, gain: 0.07, attack: 0.25, hold: 0.2, cutoff: 500, sweep: 1000, spread: 5, echo: 0.5 })
    })
  },
  gallop: () =>
    solo('moment', () => {
      for (let i = 0; i < 26; i++) {
        const swell = Math.sin((i / 26) * Math.PI)
        thud({ f: 105 + (i % 4) * 12, to: 42, at: i * 0.115 + (i % 3) * 0.018, dur: 0.12, gain: 0.05 + swell * 0.5 })
      }
    }),
  /** The tone a dead channel makes. */
  offAir: () => sine({ f: 1000, dur: 1.6, gain: 0.08, attack: 0.01, hold: 0.9 }),
  register() {
    flick({ f: 1500, dur: 0.04, gain: 0.4 })
    bell({ f: 1046.5, at: 0.05, dur: 0.7, gain: 0.07 })
    bell({ f: 1396.9, at: 0.13, dur: 0.9, gain: 0.07, echo: 0.2 })
  },
  /** Something in the seats has noticed you. */
  whisper: () => synth({ notes: [55, 58.3, 110], dur: 3, gain: 0.12, attack: 1.4, cutoff: 140, sweep: 420, echo: 0.4 }),
  key() {
    flick({ f: 2600, dur: 0.012, gain: 0.3 })
    thud({ f: 230, to: 120, dur: 0.025, gain: 0.08 })
  },
  turn: () => synth({ notes: [82.4, 164.8], glide: 1.35, dur: 0.11, gain: 0.2, cutoff: 700, sweep: 2200, voices: 2 }),
}
