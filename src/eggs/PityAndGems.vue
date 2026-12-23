<script setup lang="ts">
import { computed, ref } from 'vue'
import { sfx } from '../audio/sfx'
import { useSession } from '../composables/useSession'
import type { Player } from '../types'
import { PITY_LINES } from './lore'
import { useEggs } from './useEggs'

/** Two pieces of gacha furniture. The first one really does count. Neither one does anything. */
const props = defineProps<{ contender?: Player }>()
const session = useSession()
const eggs = useEggs()
const pokes = ref(0)

/** How many draws this contender has made since their last 5★. The dice have never asked. */
const pity = computed(() => {
  const draws = (session.drawsByPlayer.value.get(props.contender?.id ?? '') ?? []).filter((d) => d.roll)
  const last = draws.map((d) => session.unitById.value.get(d.unitId)?.rarity).lastIndexOf(5)
  return draws.length - 1 - last
})

function beg() {
  eggs.murmur(PITY_LINES[pokes.value % PITY_LINES.length].replaceAll('{n}', String(pity.value)))
  pokes.value++
  sfx.deny()
}

function shop() {
  sfx.open()
  eggs.play({ id: 'shop' })
}
</script>

<template>
  <div class="extras">
    <button type="button" @click="beg">Pity <b class="num">{{ pity }}</b> <small>(decorative)</small></button>
    <button type="button" @click="shop">Gems <b class="num">0</b> <i aria-hidden="true">+</i></button>
  </div>
</template>

<style scoped>
.extras {
  display: flex;
  gap: 0.6rem;
  margin-top: 0.8rem;
}

button {
  min-height: 2rem;
  padding: 0.15rem 0.7rem;
  font-size: 0.95rem;
  color: var(--text-dim);
  background: var(--plate);
  border: 1px solid var(--line-bright);
}

button:hover {
  color: var(--text);
  border-color: var(--cyan);
}

b {
  margin-left: 0.25rem;
  color: var(--text);
}

small {
  font-size: 0.85rem;
}

i {
  margin-left: 0.3rem;
  font-style: normal;
  font-weight: 700;
  color: var(--yellow);
}
</style>
