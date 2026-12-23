import { useSession } from '../composables/useSession'
import { synergiesIn } from './lore'
import { useEggs } from './useEggs'

/**
 * Notices what a change of hands has earned: a pair completed, a banner emptied, the whole roster
 * out. Take a `snapshot` before touching anything and call what it returns afterwards, whenever
 * the audience is ready to hear about it.
 */
export function useCelebrations() {
  const session = useSession()
  const eggs = useEggs()

  function snapshot() {
    const known = new Set(synergiesIn(session.drawnUnits.value).map((s) => s.synergy.id))
    const stock = new Map(session.banners.value.map((b) => [b.id, session.remainingOn(b.id)]))
    const wasFull = session.everythingDrawn.value

    /** Returns true if this was the one that emptied the last banner. */
    return function celebrate(): boolean {
      for (const { synergy, units } of synergiesIn(session.drawnUnits.value)) {
        if (!known.has(synergy.id)) eggs.play({ id: 'synergy', synergy, units })
      }
      const full = session.everythingDrawn.value && !wasFull
      if (full) eggs.play({ id: 'full-house' })
      else {
        const emptied = session.banners.value.find((b) => stock.get(b.id) && !session.remainingOn(b.id))
        if (emptied) eggs.play({ id: 'off-air', banner: emptied })
      }
      return full
    }
  }

  return { snapshot }
}
