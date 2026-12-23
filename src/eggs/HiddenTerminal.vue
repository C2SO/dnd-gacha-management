<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { sfx } from '../audio/sfx'
import OverlayShell from '../components/OverlayShell.vue'
import { useSession } from '../composables/useSession'
import { useEggs } from './useEggs'

const emit = defineEmits<{ close: [] }>()
const session = useSession()
const eggs = useEggs()

const lines = ref<{ text: string; tone?: 'in' | 'bad' | 'good' }[]>([
  { text: 'THUNDERDOME BROADCAST CONTROL, build 41' },
  { text: 'Authorized personnel only. You are not authorized. Type "help".' },
])
const input = ref('')
const field = ref<HTMLInputElement | null>(null)
const log = ref<HTMLElement | null>(null)
const past: string[] = []
let cursor = 0

type Reply = string | { text: string; tone?: 'bad' | 'good' }

function odds(): Reply[] {
  return session.banners.value.map((b) => {
    const left = session.remainingOn(b.id)
    return `${b.name}: ${left ? `1 in ${left}, every asset, no exceptions` : 'sold out'}`
  })
}

function leave(scene: Parameters<typeof eggs.play>[0]) {
  eggs.play(scene)
  emit('close')
}

/** Read-only by design. The most powerful thing in here is `exit`. */
const COMMANDS: Record<string, (args: string) => Reply[] | void> = {
  help: () => ['help  odds  crew  survivors  announcer  sound  sudo  whoami  ls  cycles  praise  everyone  clear  exit'],
  odds,
  crew: () =>
    session.state.players.map((p) => `${p.name || 'Unnamed'}: ${p.className ?? 'unassigned'}, ${p.fallen ? 'deceased' : 'alive (pending)'}`),
  survivors: () => ['SELECT * FROM survivors;', '0 rows returned', 'Table has never had rows. Table may be decorative.'],
  announcer: () => [{ text: 'ACCESS DENIED', tone: 'bad' }, 'This request has been logged.', 'The announcer says hello.'],
  sound: (args) => {
    const name = Object.keys(sfx).find((key) => key.toLowerCase() === args.toLowerCase())
    if (!name) return ['Sound desk. Type "sound" and one of these:', Object.keys(sfx).join('  ')]
    // The few that take a length or a rarity get a flattering one.
    const settings: Record<string, unknown[]> = { charge: [3], hold: [1.4], rewind: [0.9], scan: [0.75], flip: [4], upgrade: [5], tease: [5], rollCall: [] }
    ;(sfx as unknown as Record<string, (...settings: unknown[]) => void>)[name](...(settings[name] ?? [0]))
    return [{ text: `Playing ${name}. The neighbors have been notified.`, tone: 'good' }]
  },
  whoami: () => ['contender (you have not been told yet)'],
  ls: () => ['dice/  mops/  release_forms_unsigned/  definitely_not_a_monster.txt'],
  cat: (args) =>
    args.includes('monster') ? ['It says "definitely not a monster". The handwriting is enormous.'] : ['No cat. The cat was in season 31.'],
  sudo: (args) => {
    if (/rig|5star|five/i.test(args)) {
      sfx.crash()
      return [
        'Accessing dice…',
        'Dice have noticed.',
        { text: 'RIGGING FAILED. The dice are now rolling for you.', tone: 'bad' },
        `d20: ${1 + Math.floor(Math.random() * 3)}. Oh dear.`,
        'Odds unchanged. Odds are always unchanged. Something else has changed.',
      ]
    }
    return [{ text: 'You are not in the sudoers file. You are in a different file.', tone: 'bad' }]
  },
  cycles: () => leave({ id: 'cycles' }),
  praise: () => leave({ id: 'chapel' }),
  everyone: () => (session.everythingDrawn.value ? leave({ id: 'everyone' }) : [`Not everyone is here. Missing: ${session.state.catalog.filter((u) => !u.retired).length - session.drawnUnits.value.filter((u) => !u.retired).length}.`]),
  clear: () => {
    lines.value = []
  },
  exit: () => emit('close'),
}

async function submit() {
  const raw = input.value.trim()
  input.value = ''
  if (!raw) return
  past.push(raw)
  cursor = past.length
  lines.value.push({ text: `> ${raw}`, tone: 'in' })
  const [name, ...args] = raw.split(/\s+/)
  const command = COMMANDS[name.toLowerCase()]
  const replies = command
    ? command(args.join(' '))
    : [`${name}: command not found. So was the last person who sat here.`]
  for (const reply of replies ?? []) lines.value.push(typeof reply === 'string' ? { text: reply } : reply)
  await nextTick()
  log.value?.scrollTo({ top: log.value.scrollHeight })
}

function recall(step: number) {
  cursor = Math.max(0, Math.min(past.length, cursor + step))
  input.value = past[cursor] ?? ''
}

onMounted(() => nextTick(() => field.value?.focus()))
</script>

<template>
  <OverlayShell label="Broadcast control" :z="95" @close="$emit('close')">
    <div class="terminal" @click="field?.focus()">
      <div ref="log" class="log" aria-live="polite">
        <p v-for="(line, i) in lines" :key="i" :class="line.tone">{{ line.text }}</p>
      </div>
      <form @submit.prevent="submit">
        <label for="tty">&gt;</label>
        <input
          id="tty"
          ref="field"
          v-model="input"
          type="text"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          aria-label="Command"
          @keydown.up.prevent="recall(-1)"
          @keydown.down.prevent="recall(1)"
          @input="sfx.key"
        />
      </form>
    </div>
  </OverlayShell>
</template>

<style scoped>
.terminal {
  display: grid;
  grid-template-rows: 1fr auto;
  width: min(56rem, 100%);
  height: min(34rem, 100%);
  padding: var(--sp-4) var(--sp-5);
  font-family: var(--mono);
  font-size: 1rem;
  line-height: 1.6;
  color: var(--cyan);
  background: rgba(0, 6, 14, 0.97);
  border: 1px solid var(--cyan);
  box-shadow:
    0 0 60px -10px var(--blue),
    inset 0 0 90px rgba(31, 139, 255, 0.13);
}

.log {
  min-height: 0;
  overflow-y: auto;
  overflow-wrap: anywhere;
}

.in {
  color: var(--text);
}

.bad {
  color: var(--red);
}

.good {
  color: var(--ok);
}

form {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding-top: var(--sp-3);
  border-top: 1px solid var(--line-bright);
}

input,
input:focus-visible {
  flex: 1;
  min-width: 0;
  padding: 0;
  color: var(--text);
  background: none;
  border: 0;
  outline: none;
}
</style>
