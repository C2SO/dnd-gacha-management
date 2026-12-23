import type { Banner, SessionFile, Unit } from '../types'
import { SESSION_FORMAT, SESSION_VERSION } from '../types'
import generatedCatalog from './catalog.generated.json'
import { createId } from '../utils/random'

/** Built from `data/characters.csv` by `scripts/build-catalog.mjs`. */
export const BUNDLED_CATALOG = generatedCatalog as Unit[]

export const DND_CLASSES = [
  'Barbarian',
  'Bard',
  'Cleric',
  'Druid',
  'Fighter',
  'Monk',
  'Paladin',
  'Ranger',
  'Rogue',
  'Sorcerer',
  'Warlock',
  'Wizard',
]

/**
 * The pools assets are drawn from. Under Even Odds they carry no weighting: a banner is just
 * which assets are on offer together. Names are editable in the Session tab.
 */
export const DEFAULT_BANNERS: Banner[] = [
  { id: 1, name: 'Budget Cuts' },
  { id: 2, name: 'Hazard Pay' },
  { id: 3, name: 'Act of God' },
]

/** What the banners used to be called. A save that never renamed them moves on to the new names. */
const FORMER_NAMES = ['Opening Act', 'Prime Time', 'Main Event']

export function currentBannerName({ id, name }: Banner): string {
  return FORMER_NAMES[id - 1] === name ? (DEFAULT_BANNERS.find((b) => b.id === id)?.name ?? name) : name
}

/**
 * Portrait links the built-in roster used to carry whose art has since left its host. Saves keep their
 * own copy of the roster, so without this they would go on asking for a picture that is not there.
 */
const MOVED_ART: Record<string, string> = {
  'https://static.wikia.nocookie.net/umamusume/images/8/80/Nicenaturegame.png':
    'https://static.wikia.nocookie.net/umamusume/images/a/ad/Nice_Nature_%28Race%29.png',
}

export function withCurrentArt(unit: Unit): Unit {
  const imageUrl = MOVED_ART[unit.imageUrl]
  return imageUrl ? { ...unit, imageUrl } : unit
}

export const ROUNDS = 5

/** The round each banner opens before. A banner not listed here is open from the start. */
const BANNER_OPENS: Record<number, number> = { 2: 3, 3: 5 }

export function opensBefore(bannerId: number): number {
  return BANNER_OPENS[bannerId] ?? 1
}

export const DEFAULT_PLAYER_COUNT = 4
export const MAX_PLAYERS = DND_CLASSES.length

export function createPlayer(name: string) {
  return { id: createId('contender'), name, className: null }
}

/** Sponsor spots shown in the ticker. Pure flavor. */
export const SPONSOR_SLOGANS = [
  'Even Odds: every asset equally likely. Audited by the Thunderdome Commission, who are fine.',
  'Your sponsor thanks you for your continued participation, however brief.',
  'One die, one face per asset. No thumb on the scale. The thumb was lost in season 12.',
  'Ask your sponsor about post-match survivorship coverage. Then ask again. They heard you.',
  'The Thunderdome, where everyone gets a fair shot at getting shot.',
  'Brand visibility you can bleed for.',
  'Front row seats now include a poncho.',
  'Last season had no survivors. This season has parking.',
  'Contender merchandise ships same day. Contenders ship in several.',
  'Remember to like and subscribe. The contenders would, if they could.',
]

/** Midnight to 5am, local time. Nobody is moderating the ad slot. */
export const LATE_NIGHT_SLOGANS = [
  'Still awake? So is the thing under the arena floor.',
  'Lonely? The Thunderdome is hiring. The Thunderdome is always hiring.',
  'Gently used armor, one previous owner, one hole.',
  'It is late. The odds are still even. Go to bed.',
  'We buy teeth. No questions, some questions about the teeth.',
  'This ad was paid for by the estate of the last person who booked this ad.',
  'Hot single-use contenders in your area.',
  'If you can hear the crowd right now, there is no show on at this hour.',
]

export function isLateNight(now = new Date()): boolean {
  return now.getHours() < 5
}

export function buildDefaultSession(): SessionFile {
  return {
    format: SESSION_FORMAT,
    version: SESSION_VERSION,
    savedAt: new Date().toISOString(),
    settings: {
      classes: [...DND_CLASSES],
      banners: DEFAULT_BANNERS.map((b) => ({ ...b })),
    },
    catalog: BUNDLED_CATALOG.map((u) => ({ ...u })),
    players: Array.from({ length: DEFAULT_PLAYER_COUNT }, (_, i) => createPlayer(`Contender ${i + 1}`)),
    draws: [],
    dealtClasses: [],
    round: 1,
    rosterKnown: false,
  }
}

/**
 * Banners present in the catalog but absent from settings still need somewhere to live, so a
 * CSV that introduces "Banner 4" does not silently hide its assets.
 */
export function bannerFallback(id: number): Banner {
  return { id, name: `Banner ${id}` }
}
