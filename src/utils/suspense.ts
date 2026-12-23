/**
 * How a build-up plays out. The dice have already landed by the time this is asked, so all it
 * decides is how long the truth takes to come out.
 *
 * Every build-up starts blue. From there it can turn purple on the way up, and the lights can go
 * out at the top. Two promises hold however the script is written: it ends on the color of the best
 * asset in the summon, and it never shows a better color than that along the way.
 */
export interface BuildUp {
  /** How far up it turns purple, from 0 to 1, or null if it never does. */
  purpleAt: number | null
  /** Milliseconds of darkness at the top. Zero means the lights stay on. */
  blackout: number
}

export function planBuildUp(best: number, random: () => number = Math.random): BuildUp {
  const early = 0.5 + random() * 0.3
  // Gold is only ever found on the far side of the dark.
  if (best >= 5) return { purpleAt: random() < 0.45 ? early : null, blackout: 1100 }
  // Purple comes either way, so neither the dark nor the lack of it settles anything.
  if (best === 4) return random() < 0.5 ? { purpleAt: early, blackout: random() < 0.4 ? 900 : 0 } : { purpleAt: null, blackout: 1000 }
  // Now and then the lights go out and it turns out to be nothing.
  return { purpleAt: null, blackout: random() < 0.12 ? 1000 : 0 }
}
