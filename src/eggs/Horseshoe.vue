<script setup lang="ts">
import type { Unit } from '../types'
import { sfx } from '../audio/sfx'
import { splitName } from '../utils/unitPresentation'
import { BLESSINGS } from './lore'
import { pray } from './devotion'
import { useEggs } from './useEggs'

const props = defineProps<{ unit: Unit }>()
const eggs = useEggs()

function bless() {
  const { base } = splitName(props.unit.name)
  // Enough prayers in one sitting and the chapel doors open by themselves. Phones have no
  // keyboard to type the password on, so this is their way in.
  if (pray()) return eggs.play({ id: 'chapel' })
  sfx.blessing()
  eggs.murmur(`${BLESSINGS[Math.floor(Math.random() * BLESSINGS.length)]} Praise ${base}.`)
}
</script>

<template>
  <button class="shoe" type="button" aria-label="Horseshoe" @click.stop="bless">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 3C3 9 3 21 12 21S21 9 17 3l-3.2 1c2.6 5 2.4 12.5-1.8 12.5S7.6 9 10.2 4z" />
      <path class="holes" d="M6.6 9.5v.1M7.6 14.5v.1M17.4 9.5v.1M16.4 14.5v.1" />
    </svg>
  </button>
</template>

<style scoped>
.shoe {
  display: grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  opacity: 0.5;
  transition:
    opacity 0.2s,
    transform 0.4s var(--out);
}

.shoe:hover,
.shoe:focus-visible {
  opacity: 1;
  transform: rotate(-14deg) scale(1.2);
}

svg {
  width: 1.15rem;
  fill: var(--rarity, var(--cyan));
}

.holes {
  stroke: var(--void);
  stroke-width: 1.6;
  stroke-linecap: round;
}
</style>
