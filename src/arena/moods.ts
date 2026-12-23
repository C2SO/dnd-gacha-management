export type Rgb = readonly [number, number, number]

/** Everything about the arena that a scene can ask for. All values ease toward their target. */
export interface Mood {
  line: Rgb
  hot: Rgb
  /** Grid cells travelled per second. */
  speed: number
  /** 0-1 strength of the column of light over the vanishing point. */
  beam: number
  energy: number
  /** Overall brightness, turned down behind pages that are mostly text. */
  dim: number
  /** Dome rotation, radians per second. */
  spin: number
  /** 0 is an intact dome, 1 is a dome that has left. */
  shatter: number
}

const BLUE = { line: [0.12, 0.47, 1], hot: [0.5, 0.91, 1] } as const
const VIOLET = { line: [0.5, 0.16, 1], hot: [0.86, 0.66, 1] } as const
const GOLD = { line: [1, 0.5, 0.06], hot: [1, 0.84, 0.5] } as const
const RED = { line: [1, 0.09, 0.2], hot: [1, 0.55, 0.6] } as const

const REST = { speed: 0.14, beam: 0, energy: 0.4, dim: 1, spin: 0.045, shatter: 0 }

export const MOODS = {
  stage: { ...BLUE, ...REST },
  page: { ...BLUE, ...REST, dim: 0.32, speed: 0.08, energy: 0.25 },
  /** Somebody cut the power. */
  blackout: { ...BLUE, ...REST, dim: 0.03, energy: 0, speed: 0.04 },
  death: { ...RED, ...REST, energy: 0.8 },
  chapel: { ...GOLD, ...REST, speed: 0.03, dim: 0.5 },
} satisfies Record<string, Mood>

const BY_RARITY: Record<number, { line: Rgb; hot: Rgb }> = { 3: BLUE, 4: VIOLET, 5: GOLD }

/** The build-up: the whole arena tears toward the beam in the color of what is coming. */
export function chargeMood(rarity: number, progress: number): Mood {
  return {
    ...(BY_RARITY[rarity] ?? BLUE),
    speed: 1 + progress * 9,
    beam: 0.25 + progress * 0.75,
    energy: 0.6 + progress * 0.6,
    dim: 1,
    spin: 0.2 + progress * 1.6,
    shatter: 0,
  }
}

export function revealMood(rarity: number): Mood {
  const five = rarity === 5
  return {
    ...(BY_RARITY[rarity] ?? BLUE),
    speed: five ? 0.5 : 0.2,
    beam: five ? 0.35 : 0.12,
    energy: five ? 1 : 0.6,
    dim: 1,
    spin: 0.08,
    shatter: 0,
  }
}

export function rarityRgb(rarity: number): Rgb {
  return (BY_RARITY[rarity] ?? BLUE).hot
}
