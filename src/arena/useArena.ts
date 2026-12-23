import { Arena } from './arena'
import { MOODS, type Mood, type Rgb } from './moods'

/**
 * One arena for the whole app. Views talk to this rather than the renderer so that every call is
 * safe before the canvas mounts and on machines where it never will.
 */
let arena: Arena | null = null
let resting: Mood = MOODS.stage
let override: Mood | null = null

export function mountArena(canvas: HTMLCanvasElement) {
  try {
    arena = new Arena(canvas)
    arena.setMood(override ?? resting, 1.6)
  } catch (error) {
    console.warn('Arena unavailable, using the flat backdrop.', error)
    arena = null
    document.documentElement.classList.add('no-gl')
  }
}

export function unmountArena() {
  arena?.destroy()
  arena = null
}

/** The mood to return to whenever nothing dramatic is happening. */
export function setRestingMood(mood: Mood) {
  resting = mood
  if (!override) arena?.setMood(mood)
}

/** Takes the arena over for a scene. Pass null to hand it back. */
export function setSceneMood(mood: Mood | null, rate = 5) {
  override = mood
  arena?.setMood(mood ?? resting, mood ? rate : 2)
}

export const burst = (x: number, y: number, color: Rgb, count: number, power?: number) =>
  arena?.burst(x, y, color, count, power)
export const rain = (colors: readonly Rgb[], count: number) => arena?.rain(colors, count)
export const ripple = (color: Rgb) => arena?.ripple(color)
export const overRedTrail = (x: number, y: number) => arena?.overRedTrail(x, y) ?? false
