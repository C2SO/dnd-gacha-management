<script setup lang="ts">
import { computed } from 'vue'
import { useSession } from '../composables/useSession'

/** The die itself, laid flat: one cell per face, hollow once drawn. Every cell is equally likely. */
const props = defineProps<{ bannerId: number }>()
const session = useSession()

const cells = computed(() =>
  session.state.catalog
    .filter((u) => u.bannerId === props.bannerId && !u.retired)
    .map((u) => ({ id: u.id, rarity: u.rarity, drawn: session.takenUnitIds.value.has(u.id) }))
    .sort((a, b) => a.rarity - b.rarity || a.id - b.id),
)
const left = computed(() => cells.value.filter((c) => !c.drawn).length)
const stock = computed(() => session.stockFor(props.bannerId))
</script>

<template>
  <div class="meter">
    <p v-if="left" class="odds"><b class="num">1 in {{ left }}</b> for every asset left</p>
    <p v-else class="odds"><b class="num">Sold out</b> nothing left to draw</p>
    <div class="cells" aria-hidden="true">
      <i v-for="cell in cells" :key="cell.id" :data-rarity="cell.rarity" :class="{ drawn: cell.drawn }"></i>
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
