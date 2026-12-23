const NEEDED = 5
let prayers = 0

/** Counts a prayer. True on every fifth, which is how many the faithful consider polite. */
export function pray(): boolean {
  prayers = (prayers + 1) % NEEDED
  return prayers === 0
}
