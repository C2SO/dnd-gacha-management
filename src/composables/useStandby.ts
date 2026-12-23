import { ref } from 'vue'

/**
 * Stand by: for when the screen stays up while the table is busy with something else. The show
 * stops filling silences, so no audience leaning in and no announcer talking to himself. He
 * still reacts to whatever people do. It belongs to this screen, not to the save file.
 */
const KEY = 'even-odds-standby'

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export const standby = ref(read())

export function toggleStandby() {
  standby.value = !standby.value
  try {
    localStorage.setItem(KEY, standby.value ? '1' : '0')
  } catch {
    // Storage is blocked; the choice lasts as long as the tab does.
  }
}
