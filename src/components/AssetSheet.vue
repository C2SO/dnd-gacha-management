<script setup lang="ts">
import { computed } from 'vue'
import type { Unit } from '../types'
import { splitName } from '../utils/unitPresentation'
import { isUma } from '../eggs/lore'
import Horseshoe from '../eggs/Horseshoe.vue'
import Portrait from './Portrait.vue'
import RarityStars from './RarityStars.vue'
import StatSheet from './StatSheet.vue'

/** A result with its whole stat block showing, for running a batch without opening each one. */
const props = withDefaults(defineProps<{ unit: Unit; roll?: number | null; poolSize?: number | null }>(), {
  roll: null,
  poolSize: null,
})
const name = computed(() => splitName(props.unit.name))
</script>

<template>
  <article class="panel sheet" :data-rarity="unit.rarity">
    <header>
      <div class="thumb"><Portrait :unit="unit" :zoom="0.62" :level="46" /></div>
      <div class="ident">
        <RarityStars :rarity="unit.rarity" />
        <h3>{{ name.base }}</h3>
        <p v-if="name.epithet">{{ name.epithet }}</p>
        <p class="label">{{ unit.game }}, {{ unit.role }}, banner {{ unit.bannerId }}</p>
      </div>
      <div v-if="roll !== null" class="roll num">{{ roll }}<small v-if="poolSize">of {{ poolSize }}</small></div>
      <Horseshoe v-if="isUma(unit)" class="shoe" :unit="unit" />
    </header>
    <StatSheet :unit="unit" />
  </article>
</template>

<style scoped>
.sheet {
  padding: var(--sp-4);
  border-color: color-mix(in srgb, var(--rarity) 60%, transparent);
}

header {
  position: relative;
  display: grid;
  grid-template-columns: 5rem 1fr auto;
  gap: var(--sp-4);
  margin-bottom: var(--sp-4);
}

.thumb {
  height: 6rem;
  background: color-mix(in srgb, var(--rarity) 24%, var(--plate-solid));
}

h3 {
  margin: 0.35rem 0 0.2rem;
  font-size: 1.5rem;
  overflow-wrap: anywhere;
}

.roll {
  font-size: 2rem;
  font-weight: 900;
  line-height: 1;
  text-align: right;
}

.roll small {
  display: block;
  font-family: var(--ui);
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--text-dim);
}

.shoe {
  position: absolute;
  right: 0;
  bottom: 0;
}
</style>
