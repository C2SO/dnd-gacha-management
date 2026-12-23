<script setup lang="ts">
import { computed } from 'vue'
import type { Unit } from '../types'
import { useSession } from '../composables/useSession'

/**
 * The die itself, laid flat: one cell per face, hollow once drawn. Every cell is equally likely.
 *
 * Beside a stage, `lit` is the asset standing on it, and pointing at a cell asks for that one.
 */
const props = defineProps<{ bannerId: number; lit?: number }>()
const emit = defineEmits<{ point: [unit: Unit | null] }>()
const session = useSession()

/**
 * A lit cell puts a silhouette to a spot on the grid. While the roster is secret that spot must not
 * say how rare they are, so the cells lose their color and their order.
 */
const secret = computed(() => props.lit !== undefined && !session.state.rosterKnown)
/** Not the order the stage goes in, or the light would march along the row instead of jumping about. */
const scatter = (id: number) => (id * 37) % 97

const cells = computed(() =>
  session.state.catalog
    .filter((u) => u.bannerId === props.bannerId && !u.retired)
    .map((unit) => ({ unit, drawn: session.takenUnitIds.value.has(unit.id) }))
    .sort(({ unit: a }, { unit: b }) => (secret.value ? scatter(a.id) - scatter(b.id) : a.rarity - b.rarity) || a.id - b.id),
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
        :data-rarity="secret ? undefined : unit.rarity"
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
  background: var(--rarity, var(--blue));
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

/* Whoever is on stage. A drawn one lights up around its hollow, so it still reads as drawn. */
i.lit {
  position: relative;
  background: var(--white);
  box-shadow:
    0 0 0 2px var(--cyan),
    0 0 16px 3px var(--cyan);
  transition: none;
}

i.lit.drawn {
  background: transparent;
  box-shadow:
    inset 0 0 0 2.5px var(--white),
    0 0 0 2px var(--cyan),
    0 0 16px 3px var(--cyan);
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
