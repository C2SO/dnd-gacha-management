<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { Unit } from '../types'
import { splitName } from '../utils/unitPresentation'
import { useAnnouncer } from '../composables/useAnnouncer'
import { useSession } from '../composables/useSession'
import { isUma } from '../eggs/lore'
import { sfx } from '../audio/sfx'
import Horseshoe from '../eggs/Horseshoe.vue'
import OverlayShell from './OverlayShell.vue'
import Portrait from './Portrait.vue'
import RarityStars from './RarityStars.vue'
import StatSheet from './StatSheet.vue'

/** Full sheet for one asset. The draw, codex and showcase all open this same one. */
const props = withDefaults(
  defineProps<{ unit: Unit; roll?: number | null; poolSize?: number | null; claimedBy?: string | null }>(),
  { roll: null, poolSize: null, claimedBy: null },
)
const emit = defineEmits<{ close: [] }>()

const session = useSession()
const announcer = useAnnouncer()

const name = computed(() => splitName(props.unit.name))
/** Set once somebody holds this asset, which is when it starts having a history. */
const draw = computed(() => session.drawByUnit.value.get(props.unit.id))

onMounted(sfx.open)

function close() {
  sfx.close()
  emit('close')
}

function handTo(playerId: string) {
  session.assignAsset(props.unit.id, playerId)
  sfx.select()
  emit('close')
}

/** Asks twice, because the note and the ledger entry go with it. */
const returning = ref(false)
function giveBack() {
  if (!returning.value) return (returning.value = true)
  session.releaseAsset(props.unit.id)
  close()
}

/** Closes afterwards: mid-fight this is a two-tap job, and the announcer needs the room. */
function toggleLost() {
  if (!draw.value) return
  const round = draw.value.lost ?? session.state.round
  session.toggleLost(draw.value)
  const { lost, playerId } = draw.value
  const count = session.drawsByPlayer.value.get(playerId)?.filter((d) => d.lost).length ?? 0
  announcer.cue(lost ? 'lost' : 'back', session.playerById.value.get(playerId)?.name, { asset: name.value.base, round, count })
  if (lost) sfx.deny()
  else sfx.revive()
  emit('close')
}
</script>

<template>
  <OverlayShell :label="unit.name" :z="80" @close="close">
    <div class="modal" :data-rarity="unit.rarity">
      <figure class="art">
        <Portrait :unit="unit" size="lg" look="scan" :zoom="0.36" :level="30" :slack="30" :alt="`${unit.name} portrait`" eager />
        <Horseshoe v-if="isUma(unit)" class="shoe" :unit="unit" />
      </figure>

      <div class="data">
        <header>
          <div>
            <RarityStars class="stars" :rarity="unit.rarity" />
            <h2>{{ name.base }}</h2>
            <p v-if="name.epithet" class="epithet">{{ name.epithet }}</p>
          </div>
          <button class="btn btn-sm" type="button" @click="close">Close</button>
        </header>

        <p class="facts">
          {{ unit.role }} from {{ unit.game }}, banner {{ unit.bannerId }}.
          <template v-if="roll !== null">Rolled {{ poolSize ? `${roll} of ${poolSize}` : roll }}.</template>
          <template v-else-if="draw && !draw.roll">Handed over, not rolled.</template>
          {{ ' ' }}<strong v-if="claimedBy">Fights for {{ claimedBy }}.</strong>
          {{ ' ' }}<strong v-if="unit.retired" class="retired">Retired: out of the draw pool.</strong>
          {{ ' ' }}<strong v-if="draw?.lost" class="retired">Lost in round {{ draw.lost }}.</strong>
        </p>

        <div v-if="draw" class="record">
          <textarea
            :value="draw.note"
            rows="2"
            maxlength="400"
            placeholder="Notes: gear, HP left"
            :aria-label="`Notes for ${unit.name}`"
            @input="session.setNote(draw, ($event.target as HTMLTextAreaElement).value)"
          ></textarea>
          <button class="btn" :class="{ 'btn-danger': !draw.lost }" type="button" @click="toggleLost">
            {{ draw.lost ? 'Revive' : 'Mark lost' }}
          </button>
        </div>
        <div v-if="draw" class="record hands">
          <label>
            <span>Fights for</span>
            <select :value="draw.playerId" @change="handTo(($event.target as HTMLSelectElement).value)">
              <option v-for="p in session.state.players" :key="p.id" :value="p.id">{{ p.name || 'Unnamed' }}</option>
            </select>
          </label>
          <button class="btn" :class="{ 'btn-danger': returning }" type="button" @click="giveBack">
            {{ returning ? 'Really return it?' : 'Return to banner' }}
          </button>
        </div>

        <StatSheet :unit="unit" />
      </div>
    </div>
  </OverlayShell>
</template>

<style scoped>
.modal {
  display: grid;
  grid-template-columns: minmax(16rem, 2fr) 3fr;
  width: min(64rem, 100%);
  height: min(46rem, 100%);
  background: var(--plate-solid);
  border: 1px solid var(--rarity);
  box-shadow: 0 0 70px -20px var(--rarity);
  animation: rise 0.35s var(--out) both;
}

@keyframes rise {
  from {
    transform: translateY(18px);
  }
}

.art {
  position: relative;
  min-height: 0;
  background:
    repeating-linear-gradient(90deg, color-mix(in srgb, var(--rarity) 26%, transparent) 0 1px, transparent 1px 2.5rem),
    repeating-linear-gradient(color-mix(in srgb, var(--rarity) 26%, transparent) 0 1px, transparent 1px 2.5rem),
    radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--rarity) 42%, var(--plate-solid)), var(--plate-solid) 75%);
}

.shoe {
  position: absolute;
  left: 0.75rem;
  bottom: 0.75rem;
}

.data {
  min-height: 0;
  overflow-y: auto;
  padding: var(--sp-5);
}

header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--sp-4);
}

.stars {
  font-size: 1.3rem;
}

h2 {
  margin-top: var(--sp-2);
  font-size: clamp(1.9rem, 4.2vw, 3rem);
  overflow-wrap: anywhere;
}

.epithet {
  margin-top: 0.2rem;
  font-size: 1.15rem;
}

.facts {
  margin: var(--sp-3) 0 var(--sp-4);
  color: var(--text-dim);
}

.facts strong {
  color: var(--cyan);
}

.facts .retired {
  color: var(--red-soft);
}

.record {
  display: flex;
  gap: var(--sp-3);
  margin-bottom: var(--sp-4);
}

.hands label {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--sp-3);
  min-width: 0;
  color: var(--text-dim);
  white-space: nowrap;
}

.hands select {
  flex: 1;
  min-width: 0;
}

.record textarea {
  flex: 1;
  min-width: 0;
  resize: vertical;
}

@media (max-width: 720px) {
  .modal {
    display: block;
    overflow-y: auto;
  }
  .art {
    height: 19rem;
  }
  .data {
    overflow: visible;
    padding: var(--sp-4);
  }
}
</style>
