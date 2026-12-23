/**
 * How a summon keeps people guessing.
 *
 * One rule: nothing in this file is ever told what was drawn. Length, style and color are picked
 * blind, so there is nothing to read into any of them. The result is only looked at when the
 * script has run out, by whoever is playing it.
 */
type Random = () => number

export type Beat =
  /** Everything winds up. The dice settle during the climb that `locks`. */
  | { kind: 'climb'; ms: number; from: number; to: number; locks: boolean }
  /** The lights are out and a heart is beating. */
  | { kind: 'dark'; ms: number; hearts: number }
  /** The power comes and goes. */
  | { kind: 'brownout'; ms: number }
  /** It was going so well. Everything runs backwards. */
  | { kind: 'rewind'; ms: number; from: number }
  /** Everything stops at the very top. */
  | { kind: 'freeze'; ms: number }
  /** The color goes round and round, slower and slower. */
  | { kind: 'wheel'; ms: number }

const SCRIPTS = {
  blackout: (ms) => [
    { kind: 'climb', ms: ms(2600, 3400), from: 0, to: 1, locks: true },
    { kind: 'dark', ms: ms(900, 1500), hearts: 2 },
  ],
  brownout: (ms) => [
    { kind: 'climb', ms: ms(1200, 1700), from: 0, to: 0.55, locks: false },
    { kind: 'brownout', ms: ms(500, 750) },
    { kind: 'climb', ms: ms(1200, 1700), from: 0.5, to: 1, locks: true },
    { kind: 'brownout', ms: ms(400, 800) },
  ],
  falseStart: (ms) => [
    { kind: 'climb', ms: ms(1300, 1900), from: 0, to: 0.75, locks: false },
    { kind: 'rewind', ms: ms(700, 1000), from: 0.75 },
    { kind: 'climb', ms: ms(1500, 1900), from: 0, to: 1, locks: true },
  ],
  wheel: (ms) => [
    { kind: 'climb', ms: ms(1600, 2200), from: 0, to: 0.8, locks: true },
    { kind: 'wheel', ms: ms(2200, 2800) },
  ],
  silence: (ms) => [
    { kind: 'climb', ms: ms(1400, 1900), from: 0, to: 0.7, locks: true },
    { kind: 'dark', ms: ms(2200, 3000), hearts: 4 },
  ],
  freeze: (ms) => [
    { kind: 'climb', ms: ms(2700, 3500), from: 0, to: 1, locks: true },
    { kind: 'freeze', ms: ms(900, 1500) },
  ],
} satisfies Record<string, (ms: (low: number, high: number) => number) => Beat[]>

export type ScriptName = keyof typeof SCRIPTS
export const SCRIPT_NAMES = Object.keys(SCRIPTS) as ScriptName[]

export interface BuildUp {
  name: ScriptName
  beats: Beat[]
  /** Whether it ends by showing its color. Otherwise it goes straight to the cards and says nothing. */
  verdict: boolean
}

/** Never the same script twice running, which is the quickest way for a trick to get old. */
export function planBuildUp(previous: ScriptName | null = null, random: Random = Math.random): BuildUp {
  const ms = (low: number, high: number) => Math.round(low + random() * (high - low))
  const options = SCRIPT_NAMES.filter((n) => n !== previous)
  const name = options[Math.floor(random() * options.length)]
  // A wheel has to stop somewhere. The rest are free to keep it to themselves.
  return { name, beats: SCRIPTS[name](ms), verdict: name === 'wheel' || random() < 0.6 }
}

/** `glow` is the color a waiting card is bluffing with. Zero is a card holding perfectly still. */
export interface CardBeat {
  glow: 0 | 3 | 4 | 5
  ms: number
}

/** How one card makes up its mind. Every kind of card can do every one of these. */
export function planCard(random: Random = Math.random): CardBeat[] {
  const ms = (low: number, high: number) => Math.round(low + random() * (high - low))
  const roll = random()
  if (roll < 0.36) return [{ glow: 3, ms: ms(260, 420) }]
  if (roll < 0.56) return [{ glow: 3, ms: ms(500, 700) }, { glow: 0, ms: ms(500, 900) }]
  if (roll < 0.74) return [{ glow: 3, ms: 350 }, { glow: 4, ms: ms(500, 900) }]
  if (roll < 0.88) {
    return [{ glow: 3, ms: 300 }, { glow: 5, ms: 110 }, { glow: 3, ms: ms(250, 450) }, { glow: 4, ms: 140 }, { glow: 3, ms: ms(200, 500) }]
  }
  return [{ glow: 3, ms: 350 }, { glow: 4, ms: ms(500, 700) }, { glow: 5, ms: ms(700, 1000) }]
}
