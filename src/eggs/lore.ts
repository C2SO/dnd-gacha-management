import type { Unit } from '../types'
import { splitName } from '../utils/unitPresentation'

/** Things the show knows about its assets that the CSV does not. SPOILERS: see docs/EASTER_EGGS.md. */

const UMA = 'Umamusume'

export const isUma = (unit: Unit) => unit.game === UMA

export const isHaruUrara = (unit: Unit) => isUma(unit) && splitName(unit.name).base === 'Haru Urara'

export interface Synergy {
  id: string
  title: string
  line: string
  /** Sponsor and base name of everyone who has to have been summoned. */
  needs: readonly (readonly [game: string, name: string])[]
}

/** Assets with history, whoever ends up holding them. Cosmetic: the show notices, the dice do not. */
export const SYNERGIES: readonly Synergy[] = [
  {
    id: 'dinner',
    title: 'Dinner is served',
    line: 'Senshi has found Falin. Whatever dies in the arena tonight, nothing goes to waste.',
    needs: [['Sword of Convallaria', 'Senshi'], ['Sword of Convallaria', 'Falin']],
  },
  {
    id: 'witcher',
    title: 'Wind’s howling',
    line: 'Geralt and Yennefer are both in the arena. It is going exactly as well as it always does.',
    needs: [['Sword of Convallaria', 'Geralt'], ['Sword of Convallaria', 'Yennefer']],
  },
  {
    id: 'captain',
    title: 'Captain aboard',
    line: 'Francis Drake once sailed the Golden Hind around the world. The ship has some feedback.',
    needs: [['Fate GO', 'Francis Drake'], ['Azur Lane', 'Golden Hind']],
  },
  {
    id: 'camelot',
    title: '’Tis a silly place',
    line: 'Altria has arrived at Camelot. On second thought, let us not go there.',
    needs: [['Sword of Convallaria', 'Camelot'], ['Fate GO', 'Altria Pendragon']],
  },
  {
    id: 'trilogy',
    title: 'The Adventure trilogy',
    line: 'Portsmouth Adventure, Adventure and Adventure Galley. The naming department has been let go.',
    needs: [['Azur Lane', 'Portsmouth Adventure'], ['Azur Lane', 'Adventure'], ['Azur Lane', 'Adventure Galley']],
  },
  {
    id: 'merlins',
    title: 'Two Merlins',
    line: 'Merlin and Lady Avalon insist they have never met. Neither one will stop smiling.',
    needs: [['Fate GO', 'Merlin'], ['Fate GO', 'Lady Avalon']],
  },
]

/** The synergies a group completes, with the assets that complete them. */
export function synergiesIn(group: readonly Unit[]): { synergy: Synergy; units: Unit[] }[] {
  return SYNERGIES.flatMap((synergy) => {
    const units = synergy.needs.map(([game, name]) =>
      group.find((u) => u.game === game && splitName(u.name).base === name),
    )
    return units.every((u): u is Unit => !!u) ? [{ synergy, units }] : []
  })
}

export const BLESSINGS = [
  'Blessed is the final corner, for it is there that the faithful are seen.',
  'May your stride be long and your stamina longer.',
  'She who runs last still runs. Amen.',
  'Give us this day our daily carrot.',
  'Lead us not into the outside lane, and deliver us from mud.',
  'Though I gallop through the valley of the Thunderdome, I shall fear no gate.',
  'The Goddesses are three, and all of them are fast.',
  'Forgive us our false starts.',
  'Go in peace. Go also in under two minutes.',
  'And on the seventh furlong, she did not rest.',
  'Let every hoof be raised.',
  'It is written: the turf provides.',
]

export const PITY_LINES = [
  'Draws since the last 5★: {n}. It counts. That is all it does.',
  'Every draw is even odds. Pity is not a mechanic. It is barely a feeling.',
  'The dice have been shown this number. They asked what it was for.',
  'We looked into plugging it in. The committee laughed for eleven minutes.',
  'Your pity has been forwarded to someone who will not read it.',
  'A 5★ sets it back to 0. So does shame, eventually.',
  'It says {n}. It will say something else later. That is the whole feature.',
]

/** What the show does when a contender with this name takes the stage. Past seasons, all dead. */
export const PAST_SEASONS = [
  { season: 40, names: ['Brannic Vale', 'Tilly Underfoot', 'Oskar the Damp', 'Sister Maren'], cause: 'The floor.' },
  { season: 39, names: ['Quill', 'Hadrian Moss', 'Peb', 'Ysolde Karr'], cause: 'Each other, then the floor.' },
  { season: 38, names: ['Dorn Halfhand', 'Dorn Otherhand', 'Wick', 'Lady Ferrow'], cause: 'A disagreement about whose turn it was.' },
  { season: 37, names: ['Gregor', 'Gregor’s Horse', 'Nim', 'Ansel Pike'], cause: 'Victory lap.' },
  { season: 36, names: ['The Unkillable Roth', 'Bex', 'Cassia Thorne', 'Umber'], cause: 'Roth went first.' },
]
