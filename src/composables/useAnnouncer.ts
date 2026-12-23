import { ref } from 'vue'
import { INTERRUPTED, LINES, STAKES, type Cue } from '../data/announcer'
import { sfx } from '../audio/sfx'
import { useSession } from './useSession'
import { standby } from './useStandby'

/** The voice of the broadcast. Speaks up after big moments and, now and then, for no reason. */

const HOLD_MS = 8000
const IDLE_MIN_MS = 150_000
const IDLE_SPREAD_MS = 120_000
/** Ordinary draws only get a comment some of the time, or the joke wears out by round two. */
const CHANCE: Partial<Record<Cue, number>> = { draw: 0.3, dud: 0.7, class: 0.5 }

const speech = ref<{ key: number; text: string } | null>(null)
const recent: string[] = []
let interruptions = 0
/** True while cards are being turned. Anything he said, old or new, would read as a hint. */
let offMic = false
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

  function cue(kind: Cue, name?: string, details: Record<string, string | number> = {}) {
    if (offMic || Math.random() > (CHANCE[kind] ?? 1)) return
    const stakes = STAKES.find((s) => state.round >= s.from)?.stakes ?? 'low'
    const lines = LINES[kind][stakes]
    const fresh = lines.filter((line) => !recent.includes(line))
    const line = (fresh.length ? fresh : lines)[Math.floor(Math.random() * (fresh.length || lines.length))]
    recent.push(line)
    if (recent.length > 8) recent.shift()
    const words: Record<string, string | number> = { name: name || 'contender', ...details }
    say(line.replace(/\{(\w+)\}/g, (slot, key) => String(words[key] ?? slot)))
    schedule()
  }

  function schedule() {
    clearTimeout(idle)
    idle = setTimeout(() => {
      // Talking over a cutscene, a fight or an empty room is unprofessional.
      if (standby.value || document.hidden || document.body.classList.contains('locked')) schedule()
      else cue('idle')
    }, IDLE_MIN_MS + Math.random() * IDLE_SPREAD_MS)
  }

  function setQuiet(quiet: boolean) {
    offMic = quiet
    if (!quiet) return
    clearTimeout(hold)
    speech.value = null
  }

  function interrupt() {
    say(INTERRUPTED[Math.min(interruptions, INTERRUPTED.length - 1)])
    interruptions++
  }

  return { speech, cue, setQuiet, interrupt, schedule }
}
