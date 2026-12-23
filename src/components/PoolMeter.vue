<script setup lang="ts">
import { computed } from 'vue'
import type { Unit } from '../types'
import { useSession } from '../composables/useSession'

/**
 * The die itself, laid flat: one light per face, colored by rarity and out once drawn. Every one
 * still burning is equally likely.
 *
 * Beside a stage, `lit` is the asset standing on it, and pointing at a cell asks for that one. That
 * does tell the table how rare a silhouette is, which is fine: the colors are worth more.
 */
const props = defineProps<{ bannerId: number; lit?: number }>()
const emit = defineEmits<{ point: [unit: Unit | null] }>()
const session = useSession()

const cells = computed(() =>
  session.state.catalog
    .filter((u) => u.bannerId === props.bannerId && !u.retired)
    .map((unit) => ({ unit, drawn: session.takenUnitIds.value.has(unit.id) }))
    .sort(({ unit: a }, { unit: b }) => a.rarity - b.rarity || a.id - b.id),
)
const left = computed(() => cells.value.filter((c) => !c.drawn).length)
const stock = computed(() => session.stockFor(props.bannerId))
</script>

<template>
  <div class="meter">
    <p v-if="left" class="odds"><b class="num">1 in {{ left }}</b> for every asset left</p>
    <p v-else class="odds"><b class="num">Sold out</b> nothing left to draw</p>
    <div class="cells" aria-hidden="true" @pointerleave="emit('point', null)">
      <i
        v-for="{ unit, drawn } in cells"
        :key="unit.id"
        :data-rarity="unit.rarity"
        :class="{ drawn, lit: unit.id === lit }"
        @pointerenter="emit('point', unit)"
      ></i>
    </div>
    <p class="key">
      <span v-for="r in [3, 4, 5]" :key="r" :data-rarity="r"><b class="num">{{ stock[r] }}</b> {{ r }}★</span>
    </p>
  </div>
</template>

<style scoped>
.odds {
  color: var(--text-dim);
}

.odds b {
  margin-right: 0.35rem;
  font-size: 1.8rem;
  font-weight: 800;
  line-height: 1.1;
  color: var(--text);
}

.cells {
  display: grid;
  grid-template-columns: repeat(15, minmax(0, 1rem));
  gap: 0.3rem;
  margin: 0.6rem 0;
}

i {
  height: 1.3rem;
  background: var(--rarity);
  transition:
    background 0.4s,
    box-shadow 0.4s;
}

i[data-rarity='5'] {
  box-shadow: 0 0 9px var(--rarity);
}

i.drawn {
  background: transparent;
  box-shadow: inset 0 0 0 1.5px var(--line-bright);
}

/* Whoever is on stage, bordered in their rarity. If they are drawn the light inside stays out. */
i.lit {
  position: relative;
  background: var(--white);
  box-shadow:
    0 0 0 3px var(--rarity),
    0 0 16px 4px var(--rarity);
  transition: none;
}

i.lit.drawn {
  background: var(--void);
}

.key {
  display: flex;
  gap: var(--sp-4);
  color: var(--text-dim);
}

.key b {
  font-size: 1.1rem;
  color: var(--rarity);
}
</style>
