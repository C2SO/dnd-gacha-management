<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import type { Player } from '../types'
import { pick } from '../utils/random'
import { reducedMotion } from '../utils/motion'
import { sfx } from '../audio/sfx'
import ClassGlyph from './ClassGlyph.vue'
import VitalLine from './VitalLine.vue'

const props = withDefaults(
  defineProps<{
    player: Player
    /** All class names, used purely as flicker fodder during the reveal. */
    pool: string[]
    /** Where every class is, for setting one by hand. */
    deck: { name: string; holder: string | null; state: string }[]
    canRemove?: boolean
    canDraw?: boolean
    index?: number
  }>(),
  { canRemove: false, canDraw: true, index: 0 },
)
const emit = defineEmits<{ rename: [name: string]; note: [text: string]; assign: [className: string | null, burn: boolean]; draw: []; remove: []; fall: [] }>()

/** Off by default: setting a class by hand is usually fixing something. */
const burn = ref(false)
function assign(className: string) {
  emit('assign', className || null, burn.value)
  burn.value = false
}

const display = ref<string | null>(props.player.className)
const rolling = ref(false)
const landed = ref(false)
let timers: ReturnType<typeof setTimeout>[] = []

function clearTimers() {
  timers.forEach(clearTimeout)
  timers = []
}
onBeforeUnmount(clearTimers)

/**
 * The reveal follows the value rather than the click, so a class arriving from "Deal everyone in"
 * or a single draw animates the same way. Deliberately not `immediate`: a card mounting with a
 * class already set should show it outright rather than replay the reveal.
 */
watch(
  () => props.player.className,
  (next) => {
    clearTimers()
    rolling.value = landed.value = false
    if (!next) {
      display.value = null
      return
    }
    if (reducedMotion() || !props.pool.length) {
      display.value = next
      return
    }
    rolling.value = true
    sfx.deckDeal(props.index)
    const start = props.index * 110
    for (let i = 0; i < 9; i++) timers.push(setTimeout(() => (display.value = pick(props.pool)), start + i * 55))
    timers.push(
      setTimeout(() => {
        display.value = next
        rolling.value = false
        landed.value = true
      }, start + 9 * 55),
    )
  },
)
</script>

<template>
  <article class="contender panel" :class="{ assigned: !!player.className, rolling, landed, fallen: player.fallen }">
    <div class="glyph"><ClassGlyph :name="display" /></div>

    <p v-fit class="class">{{ display || 'No class' }}</p>

    <VitalLine class="vital" :fallen="player.fallen" :offset="index" />

    <div class="row">
      <input
        type="text"
        :value="player.name"
        aria-label="Contender name"
        maxlength="28"
        @input="$emit('rename', ($event.target as HTMLInputElement).value)"
      />
      <button v-if="canRemove" class="btn btn-sm btn-danger" type="button" :aria-label="`Remove ${player.name}`" @click="$emit('remove')">
        Remove
      </button>
    </div>

    <textarea
      :value="player.note"
      rows="2"
      maxlength="400"
      placeholder="Notes: gems, level, wounds"
      :aria-label="`Notes for ${player.name || 'this contender'}`"
      @input="$emit('note', ($event.target as HTMLTextAreaElement).value)"
    ></textarea>

    <label class="row assign">
      <span>Set class</span>
      <select :value="player.className ?? ''" @change="assign(($event.target as HTMLSelectElement).value)">
        <option value="">None</option>
        <option v-for="c in deck" :key="c.name" :value="c.name" :disabled="c.state === 'held' && c.name !== player.className">
          {{ c.name }}{{ c.state === 'burned' ? ', burned' : c.state === 'held' && c.name !== player.className ? `, held by ${c.holder}` : '' }}
        </option>
      </select>
    </label>
    <label v-if="player.className" class="row burn">
      <input v-model="burn" type="checkbox" />
      <span>Burn {{ player.className }} if I set another</span>
    </label>

    <div class="row">
      <button
        class="btn grow"
        type="button"
        :disabled="!canDraw"
        :title="player.className ? 'Burns the current class and deals the next one' : undefined"
        @click="$emit('draw')"
      >
        {{ player.className ? 'Burn and redraw' : 'Draw class' }}
      </button>
      <button class="btn btn-danger" type="button" @click="$emit('fall')">{{ player.fallen ? 'Revive' : 'Mark dead' }}</button>
    </div>

    <span v-if="player.fallen" class="stamp" aria-hidden="true">Deceased</span>
  </article>
</template>

<style scoped>
.contender {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.75rem;
  padding: var(--sp-4);
  overflow: hidden;
  transition:
    border-color 0.3s,
    box-shadow 0.3s;
}

.assigned {
  border-color: var(--line-bright);
}

.landed {
  animation: land 0.6s var(--out);
}

@keyframes land {
  from {
    border-color: var(--cyan);
    box-shadow: 0 0 60px var(--cyan);
  }
}

.glyph {
  display: grid;
  place-items: center;
  height: clamp(8rem, 23vh, 13rem);
  margin: calc(var(--sp-4) * -1) calc(var(--sp-4) * -1) 0;
  color: var(--line-bright);
  background:
    radial-gradient(closest-side at 50% 88%, color-mix(in srgb, var(--cyan) 24%, transparent), transparent),
    repeating-linear-gradient(90deg, color-mix(in srgb, var(--blue) 13%, transparent) 0 1px, transparent 1px 2rem),
    repeating-linear-gradient(color-mix(in srgb, var(--blue) 13%, transparent) 0 1px, transparent 1px 2rem);
}

.glyph svg {
  height: 74%;
  transition: color 0.2s;
}

.assigned .glyph svg {
  color: var(--cyan);
  filter: drop-shadow(0 0 14px var(--blue));
}

.rolling .glyph svg {
  opacity: 0.6;
}

.class {
  font-family: var(--display);
  font-size: 2.75rem;
  font-weight: 900;
  line-height: 1;
  white-space: nowrap;
}

.contender:not(.assigned) .class {
  color: var(--text-faint);
}

.rolling .class {
  color: var(--cyan);
}

.vital {
  height: 1.8rem;
}

.row {
  display: flex;
  gap: var(--sp-2);
}

input {
  flex: 1;
  min-width: 0;
  font-size: 1.1rem;
  font-weight: 600;
}

textarea {
  resize: vertical;
}

.assign {
  align-items: center;
  color: var(--text-dim);
  white-space: nowrap;
}

.burn {
  align-items: center;
  margin-top: -0.25rem;
  color: var(--text-dim);
}

.burn input {
  flex: none;
  width: 1.2rem;
  height: 1.2rem;
  min-height: 0;
  accent-color: var(--red);
}

.assign select {
  flex: 1;
  min-width: 0;
}

.grow {
  flex: 1;
}

.row .btn {
  padding-inline: 0.8rem;
}

.fallen {
  border-color: var(--red);
}

.fallen .glyph svg {
  color: var(--red);
  filter: none;
  opacity: 0.55;
}

.stamp {
  position: absolute;
  top: clamp(2.6rem, 8vh, 4.6rem);
  left: 50%;
  padding: 0.2rem 0.9rem;
  font-family: var(--display);
  font-size: 2rem;
  font-weight: 900;
  color: var(--red);
  background: color-mix(in srgb, var(--void) 86%, transparent);
  border: 4px solid var(--red);
  transform: translateX(-50%) rotate(-11deg);
  animation: stamp 0.32s cubic-bezier(0.3, 0, 0.6, 1) both;
}

@keyframes stamp {
  from {
    opacity: 0;
    transform: translateX(-50%) rotate(-22deg) scale(2.6);
  }
}
</style>
