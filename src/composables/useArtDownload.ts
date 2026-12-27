import { computed, ref } from 'vue'
import type { Unit } from '../types'
import { downloadArt } from '../utils/portrait'

/** Assets fetched at once. Each is two or three files, and phones choke on much more than that. */
const LANES = 4

// Shared, so a download carries on and keeps its count while people look at other screens.
const phase = ref<'idle' | 'running' | 'done'>('idle')
const total = ref(0)
const finished = ref(0)
const failed = ref(0)

async function start(units: Unit[]) {
  if (phase.value === 'running') return
  phase.value = 'running'
  total.value = units.length
  finished.value = failed.value = 0

  const queue = [...units]
  const lane = async () => {
    for (let unit = queue.shift(); unit; unit = queue.shift()) {
      if (!(await downloadArt(unit))) failed.value++
      finished.value++
    }
  }
  await Promise.all(Array.from({ length: LANES }, lane))
  phase.value = 'done'
}

/** Puts every asset's art in this browser's cache before the show, rather than as it appears. */
export function useArtDownload() {
  return { running: computed(() => phase.value === 'running'), phase, total, finished, failed, start }
}
