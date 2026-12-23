import { ref } from 'vue'
import { ACTS, INTERRUPTED, LINES, type Cue } from '../data/announcer'
import { sfx } from '../audio/sfx'
import { useSession } from './useSession'

/** The voice of the broadcast. Speaks up after big moments and, now and then, for no reason. */

const HOLD_MS = 8000
const IDLE_MIN_MS = 150_000
const IDLE_SPREAD_MS = 120_000
/** Ordinary draws only get a comment some of the time, or the joke wears out by round two. */
const CHANCE: Partial<Record<Cue, number>> = { draw: 0.3, dud: 0.7, class: 0.5 }

const speech = ref<{ key: number; text: string } | null>(null)
const recent: string[] = []
let interruptions = 0
let hold: ReturnType<typeof setTimeout> | undefined
let idle: ReturnType<typeof setTimeout> | undefined

function say(text: string) {
  clearTimeout(hold)
  speech.value = { key: Date.now(), text }
  sfx.mic()
  hold = setTimeout(() => (speech.value = null), HOLD_MS)
}

export function useAnnouncer() {
  const { state } = useSession()

  function cue(kind: Cue, name?: string) {
    if (Math.random() > (CHANCE[kind] ?? 1)) return
    const act = ACTS.find((a) => state.draws.length >= a.from)?.act ?? 'showtime'
    const lines = LINES[kind][act]
    const fresh = lines.filter((line) => !recent.includes(line))
    const line = (fresh.length ? fresh : lines)[Math.floor(Math.random() * (fresh.length || lines.length))]
    recent.push(line)
    if (recent.length > 8) recent.shift()
    say(line.replaceAll('{name}', name || 'contender'))
    schedule()
  }

  function schedule() {
    clearTimeout(idle)
    idle = setTimeout(() => {
      // Talking over a cutscene, or to an empty room, is unprofessional.
      if (document.hidden || document.body.classList.contains('locked')) schedule()
      else cue('idle')
    }, IDLE_MIN_MS + Math.random() * IDLE_SPREAD_MS)
  }

  function interrupt() {
    say(INTERRUPTED[Math.min(interruptions, INTERRUPTED.length - 1)])
    interruptions++
  }

  return { speech, cue, interrupt, schedule }
}
