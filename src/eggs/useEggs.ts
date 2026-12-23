import { ref, shallowRef } from 'vue'
import type { Banner, Unit } from '../types'
import type { Synergy } from './lore'

/**
 * The stage manager for everything hidden. One scene plays at a time and the rest wait, so a
 * lucky summon that trips three jokes at once tells them in order.
 *
 * House rule: nothing in here may touch the session. Eggs read it, never write it.
 */
export type EggScene =
  | { id: 'chapel' }
  | { id: 'terminal' }
  | { id: 'cycles' }
  | { id: 'memorial' }
  | { id: 'terms' }
  | { id: 'shop' }
  | { id: 'synergy'; synergy: Synergy; units: Unit[] }
  | { id: 'first-place'; unit: Unit }
  | { id: 'stampede'; units: Unit[] }
  | { id: 'off-air'; banner: Banner }
  | { id: 'full-house' }

const scene = shallowRef<EggScene | null>(null)
const whisper = ref<{ key: number; text: string } | null>(null)
let queue: EggScene[] = []
let settled: (() => void)[] = []
let fade: ReturnType<typeof setTimeout> | undefined

function play(next: EggScene) {
  whisper.value = null
  if (scene.value) queue.push(next)
  else scene.value = next
}

function end() {
  scene.value = null
  const next = queue.shift()
  // A beat between scenes, which also lets the outgoing one unmount cleanly.
  if (next) setTimeout(() => (scene.value = next), 180)
  else settled.splice(0).forEach((resolve) => resolve())
}

/** Resolves once nothing is playing or queued. */
function quiet(): Promise<void> {
  return scene.value || queue.length ? new Promise((resolve) => settled.push(resolve)) : Promise.resolve()
}

/** A line of small text that drifts up and is gone. */
function murmur(text: string, ms = 5200) {
  clearTimeout(fade)
  whisper.value = { key: Date.now(), text }
  fade = setTimeout(() => (whisper.value = null), ms)
}

export function useEggs() {
  return { scene, whisper, play, end, quiet, murmur }
}
