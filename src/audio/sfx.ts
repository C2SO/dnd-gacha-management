import { ref } from 'vue'

/**
 * Every sound in the show, synthesized on the spot. No audio files means nothing to download,
 * nothing to license, and nothing to fall out of sync with the repo.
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

/** Browsers only allow sound after a gesture, so the context is built on first use. */
function audio(): AudioContext | null {
  if (muted.value) return null
  if (!context) {
    if (typeof AudioContext === 'undefined') return null
    context = new AudioContext()
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -14
    limiter.ratio.value = 8
    limiter.connect(context.destination)
    master = context.createGain()
    master.gain.value = 0.55
    master.connect(limiter)

    const length = context.sampleRate * 2.4
    const impulse = context.createBuffer(2, length, context.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel)
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3
    }
    const hall = context.createConvolver()
    hall.buffer = impulse
    wet = context.createGain()
    wet.gain.value = 0.35
    wet.connect(hall).connect(master)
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
  if (context) master.gain.setTargetAtTime(muted.value ? 0 : 0.55, context.currentTime, 0.02)
  if (!muted.value) sfx.select()
}

interface Note {
  f: number
  /** Glide target. */
  to?: number
  at?: number
  dur?: number
  gain?: number
  type?: OscillatorType
  attack?: number
  /** Share sent to the hall. */
  echo?: number
}

function tone({ f, to, at = 0, dur = 0.2, gain = 0.2, type = 'triangle', attack = 0.004, echo = 0 }: Note) {
  const ctx = audio()
  if (!ctx) return
  const start = ctx.currentTime + at
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(f, start)
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + dur)
  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.exponentialRampToValueAtTime(gain, start + attack)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  osc.connect(amp).connect(master)
  if (echo) {
    const send = ctx.createGain()
    send.gain.value = echo
    amp.connect(send).connect(wet)
  }
  osc.start(start)
  osc.stop(start + dur + 0.05)
}

interface Hiss {
  from: number
  to: number
  at?: number
  dur?: number
  gain?: number
  q?: number
  attack?: number
  echo?: number
}

function hiss({ from, to, at = 0, dur = 0.3, gain = 0.2, q = 1, attack = 0.005, echo = 0 }: Hiss) {
  const ctx = audio()
  if (!ctx) return
  const start = ctx.currentTime + at
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = q
  filter.frequency.setValueAtTime(from, start)
  filter.frequency.exponentialRampToValueAtTime(to, start + dur)
  const amp = ctx.createGain()
  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.exponentialRampToValueAtTime(gain, start + attack)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  source.connect(filter).connect(amp).connect(master)
  if (echo) {
    const send = ctx.createGain()
    send.gain.value = echo
    amp.connect(send).connect(wet)
  }
  source.start(start)
}

const chord = (notes: number[], note: Omit<Note, 'f'>, strum = 0) =>
  notes.forEach((f, i) => tone({ ...note, f, at: (note.at ?? 0) + i * strum }))

export const sfx = {
  tap: () => tone({ f: 1500, to: 900, dur: 0.05, gain: 0.07, type: 'square' }),
  select() {
    tone({ f: 660, dur: 0.07, gain: 0.09, type: 'square' })
    tone({ f: 990, at: 0.05, dur: 0.1, gain: 0.08, type: 'square', echo: 0.2 })
  },
  deny() {
    tone({ f: 190, dur: 0.13, gain: 0.16, type: 'sawtooth' })
    tone({ f: 140, at: 0.12, dur: 0.22, gain: 0.16, type: 'sawtooth' })
  },
  open: () => hiss({ from: 400, to: 5200, dur: 0.22, gain: 0.09, q: 1.5, echo: 0.3 }),
  close: () => hiss({ from: 4200, to: 350, dur: 0.18, gain: 0.07, q: 1.5 }),

  /** The riser under the build-up. */
  charge(seconds: number) {
    tone({ f: 48, to: 210, dur: seconds, gain: 0.3, type: 'sawtooth', attack: seconds * 0.7 })
    tone({ f: 96, to: 640, dur: seconds, gain: 0.11, type: 'square', attack: seconds * 0.8, echo: 0.4 })
    hiss({ from: 180, to: 7200, dur: seconds, gain: 0.2, q: 0.8, attack: seconds * 0.85, echo: 0.4 })
  },
  tick: (step: number) => tone({ f: 780 + step * 34, dur: 0.028, gain: 0.05, type: 'square' }),
  /** A die settling. */
  lock(index: number) {
    tone({ f: 220 * 1.122 ** index, dur: 0.16, gain: 0.2, type: 'square', echo: 0.25 })
    hiss({ from: 2600, to: 500, dur: 0.07, gain: 0.16 })
  },
  impact() {
    tone({ f: 130, to: 30, dur: 0.75, gain: 0.7, type: 'sine', echo: 0.5 })
    hiss({ from: 3200, to: 90, dur: 0.65, gain: 0.4, q: 0.5, echo: 0.6 })
  },
  /** The fake-out breaking. */
  upgrade(rarity: number) {
    hiss({ from: 900, to: 8800, dur: 0.24, gain: 0.3, q: 0.7, echo: 0.6 })
    const root = rarity === 5 ? 523 : 392
    chord([root, root * 1.26, root * 1.5, root * 2], { dur: 0.7, gain: 0.13, type: 'sawtooth', echo: 0.7 }, 0.045)
  },
  deal: (index: number) => hiss({ from: 1500, to: 4400, at: index * 0.08, dur: 0.09, gain: 0.13, q: 2 }),
  flip(rarity: number) {
    hiss({ from: 700, to: 3600, dur: 0.14, gain: 0.16, q: 1.4 })
    if (rarity === 3) chord([392, 587], { at: 0.09, dur: 0.24, gain: 0.12, echo: 0.3 }, 0.06)
    if (rarity === 4) chord([392, 494, 587, 784], { at: 0.09, dur: 0.5, gain: 0.13, type: 'sawtooth', echo: 0.6 }, 0.055)
  },
  fiveStar() {
    sfx.impact()
    chord([262, 330, 392, 523, 659, 784, 1047], { at: 0.1, dur: 1.9, gain: 0.115, type: 'sawtooth', echo: 0.9 }, 0.065)
    chord([131, 196], { at: 0.1, dur: 2.2, gain: 0.2, echo: 0.5 })
    ;[1568, 2093, 2637, 3136].forEach((f, i) => tone({ f, at: 0.75 + i * 0.09, dur: 0.5, gain: 0.05, type: 'sine', echo: 1 }))
  },
  scan: (seconds: number) => tone({ f: 220, to: 1760, dur: seconds, gain: 0.05, type: 'square', attack: seconds * 0.4, echo: 0.6 }),

  deckDeal(index: number) {
    for (let i = 0; i < 9; i++) tone({ f: 500 + i * 60, at: index * 0.11 + i * 0.055, dur: 0.03, gain: 0.05, type: 'square' })
    chord([294, 440, 587], { at: index * 0.11 + 0.5, dur: 0.4, gain: 0.11, type: 'sawtooth', echo: 0.4 }, 0.03)
  },
  death() {
    tone({ f: 990, dur: 0.09, gain: 0.13, type: 'sine' })
    tone({ f: 990, at: 0.42, dur: 0.09, gain: 0.13, type: 'sine' })
    tone({ f: 990, at: 0.84, dur: 2.1, gain: 0.13, type: 'sine', echo: 0.5 })
    tone({ f: 70, to: 28, at: 0.84, dur: 1.1, gain: 0.5, type: 'sine' })
  },
  revive() {
    ;[0, 0.32, 0.64].forEach((at) => tone({ f: 990, at, dur: 0.09, gain: 0.13, type: 'sine', echo: 0.2 }))
    chord([392, 523, 659], { at: 0.7, dur: 0.5, gain: 0.1, echo: 0.4 }, 0.05)
  },
  /** Announcer keying the mic. */
  mic() {
    hiss({ from: 1800, to: 2400, dur: 0.07, gain: 0.08, q: 3 })
    tone({ f: 310, to: 250, at: 0.07, dur: 0.12, gain: 0.07, type: 'sawtooth' })
  },
  crash() {
    for (let i = 0; i < 9; i++) {
      hiss({ from: 200 + Math.random() * 6000, to: 100 + Math.random() * 3000, at: i * 0.075, dur: 0.06, gain: 0.26, q: 6 })
      tone({ f: 60 + Math.random() * 900, at: i * 0.08, dur: 0.05, gain: 0.13, type: 'square' })
    }
    tone({ f: 420, to: 26, at: 0.55, dur: 0.6, gain: 0.3, type: 'sawtooth' })
  },
  synergy() {
    chord([330, 415, 494, 659], { dur: 0.32, gain: 0.12, type: 'square', echo: 0.4 }, 0.085)
    chord([659, 831, 988], { at: 0.4, dur: 0.9, gain: 0.1, type: 'sawtooth', echo: 0.8 })
  },
  fanfare() {
    const line: [number, number, number][] = [
      [392, 0, 0.13], [392, 0.15, 0.13], [392, 0.3, 0.13], [523, 0.45, 0.42],
      [466, 0.9, 0.18], [523, 1.1, 0.18], [659, 1.3, 1.2],
    ]
    for (const [f, at, dur] of line) {
      tone({ f, at, dur, gain: 0.16, type: 'sawtooth', echo: 0.5 })
      tone({ f: f * 1.5, at, dur, gain: 0.07, type: 'square', echo: 0.5 })
    }
    hiss({ from: 900, to: 1500, at: 1.3, dur: 2.2, gain: 0.12, q: 0.4, attack: 0.5, echo: 0.8 })
  },
  organ() {
    const bars = [[131, 262, 330, 392], [110, 220, 262, 330], [87, 175, 220, 262], [98, 196, 247, 294], [131, 262, 330, 523]]
    bars.forEach((notes, bar) =>
      notes.forEach((f) =>
        [1, 2, 4].forEach((harmonic, i) =>
          tone({
            f: f * harmonic,
            at: bar * 1.5,
            dur: bar === 4 ? 4 : 1.7,
            gain: 0.055 / (i + 1),
            type: 'sine',
            attack: 0.09,
            echo: 0.9,
          }),
        ),
      ),
    )
  },
  blessing: () => chord([784, 988, 1175, 1568], { dur: 0.9, gain: 0.06, type: 'sine', echo: 1 }, 0.09),
  gallop() {
    for (let i = 0; i < 26; i++) {
      const at = i * 0.115 + (i % 3) * 0.018
      const swell = Math.sin((i / 26) * Math.PI)
      tone({ f: 105 + (i % 4) * 12, to: 42, at, dur: 0.09, gain: 0.04 + swell * 0.36, type: 'sine' })
      hiss({ from: 500, to: 160, at, dur: 0.05, gain: 0.03 + swell * 0.13 })
    }
  },
  /** The tone a dead channel makes. */
  offAir: () => tone({ f: 1000, dur: 1.6, gain: 0.07, type: 'sine', attack: 0.01 }),
  register() {
    tone({ f: 2093, dur: 0.09, gain: 0.1, type: 'square' })
    tone({ f: 2637, at: 0.08, dur: 0.4, gain: 0.1, type: 'square', echo: 0.5 })
  },
  whisper: () => hiss({ from: 900, to: 260, dur: 2.6, gain: 0.07, q: 5, attack: 1.2, echo: 1 }),
  key: () => tone({ f: 1100 + Math.random() * 500, dur: 0.02, gain: 0.04, type: 'square' }),
  turn: () => tone({ f: 330, to: 440, dur: 0.05, gain: 0.07, type: 'square' }),
}
