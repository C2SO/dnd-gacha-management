<script setup lang="ts">
import { computed } from 'vue'
import type { Disclosure, Unit } from '../types'
import { splitName } from '../utils/unitPresentation'
import { isUma } from '../eggs/lore'
import Horseshoe from '../eggs/Horseshoe.vue'
import Portrait from './Portrait.vue'
import RarityStars from './RarityStars.vue'

/** An asset as a collectible: draw results, codex tiles and the team showcase all use this. */
const props = withDefaults(
  defineProps<{
    unit: Unit
    look?: 'color' | 'blueprint' | 'scan'
    roll?: number | null
    poolSize?: number | null
    /** Shown across the foot of the card, e.g. who holds it. */
    note?: string
    stats?: boolean
    size?: 'sm' | 'lg'
    eager?: boolean
    /** Anything short of `full` is a silhouette that says only what it is allowed to. */
    disclosure?: Disclosure
  }>(),
  { look: 'color', roll: null, poolSize: null, note: '', stats: false, size: 'sm', eager: false, disclosure: 'full' },
)
defineEmits<{ open: [] }>()

const name = computed(() => splitName(props.unit.name))
</script>

<template>
  <article v-if="disclosure !== 'full'" class="card unknown" :data-rarity="disclosure === 'listed' ? unit.rarity : 0">
    <div class="art"><Portrait :unit="unit" look="blueprint" :size="size" :zoom="0.41" :level="33" anonymous /></div>
    <span class="query" aria-hidden="true">?</span>
    <div class="text">
      <template v-if="disclosure === 'listed'">
        <RarityStars :rarity="unit.rarity" />
        <h3 class="name">{{ name.base }}</h3>
        <p v-if="name.epithet" class="epithet">{{ name.epithet }}</p>
      </template>
      <h3 v-else class="name" aria-label="Not drawn yet">???</h3>
      <p v-if="note" class="note">{{ note }}</p>
    </div>
  </article>

  <article v-else class="card" :class="look" :data-rarity="unit.rarity">
    <div class="art">
      <Portrait :unit="unit" :look="look" :size="size" :eager="eager" :zoom="0.41" :level="33" />
    </div>
    <span v-if="roll !== null" class="roll num">{{ roll }}<small v-if="poolSize">of {{ poolSize }}</small></span>
    <div class="text">
      <RarityStars :rarity="unit.rarity" />
      <h3 class="name">{{ name.base }}</h3>
      <p v-if="name.epithet" class="epithet">{{ name.epithet }}</p>
      <p class="sponsor">{{ unit.game }}, {{ unit.role }}</p>
      <p v-if="stats" class="stats num">
        <span>{{ unit.hp || '—' }}<small>HP</small></span>
        <span>{{ unit.ac || '—' }}<small>AC</small></span>
        <span>+{{ unit.attackBonus || '0' }}<small>hit</small></span>
      </p>
      <p v-if="note" class="note">{{ note }}</p>
    </div>
    <button class="hit" type="button" :aria-label="`Open ${unit.name}`" @click="$emit('open')"></button>
    <Horseshoe v-if="isUma(unit)" class="shoe" :unit="unit" />
  </article>
</template>

<style scoped>
.card {
  position: relative;
  container-type: inline-size;
  aspect-ratio: 5 / 8;
  overflow: hidden;
  background: linear-gradient(color-mix(in srgb, var(--rarity) 26%, var(--plate-solid)), var(--plate-solid) 70%);
  border: 1px solid color-mix(in srgb, var(--rarity) 65%, transparent);
  transition:
    transform 0.25s var(--out),
    border-color 0.15s,
    box-shadow 0.25s;
}

.card::before {
  content: '';
  position: absolute;
  inset: 0;
  background:
    repeating-linear-gradient(90deg, color-mix(in srgb, var(--rarity) 22%, transparent) 0 1px, transparent 1px 12.5%),
    repeating-linear-gradient(color-mix(in srgb, var(--rarity) 22%, transparent) 0 1px, transparent 1px 7.8%);
  mask-image: linear-gradient(#000, transparent 65%);
}

.card[data-rarity='5'] {
  box-shadow: 0 0 26px -6px var(--rarity);
}

.card:has(.hit:hover),
.card:has(.hit:focus-visible) {
  transform: translateY(-5px);
  border-color: var(--rarity);
  box-shadow: 0 0 34px -4px var(--rarity);
}

.art {
  position: absolute;
  inset: 0;
}

.unknown .note {
  color: var(--text-dim);
}

.query {
  position: absolute;
  inset: 0 0 22%;
  display: grid;
  place-items: center;
  font-family: var(--display);
  font-size: 60cqi;
  font-weight: 900;
  line-height: 1;
  color: var(--cyan);
  text-shadow: 0 0 30px var(--blue);
  opacity: 0;
  transform: scale(0.8);
  transition:
    opacity 0.2s,
    transform 0.3s var(--out);
}

.unknown:hover .query {
  opacity: 0.9;
  transform: none;
}

.unknown .art {
  transition: opacity 0.2s;
}

.unknown:hover .art {
  opacity: 0.3;
}

.text {
  position: absolute;
  inset: auto 0 0;
  padding: 3.2rem 0.75rem 0.7rem;
  background: linear-gradient(transparent, color-mix(in srgb, var(--void) 88%, transparent) 34%, color-mix(in srgb, var(--void) 96%, transparent));
}

.name {
  margin-top: 0.3rem;
  font-size: clamp(0.9rem, 9.5cqi, 1.45rem);
  line-height: 1.02;
  overflow-wrap: anywhere;
}

.epithet,
.sponsor {
  font-size: 0.875rem;
  line-height: 1.25;
  color: var(--text-dim);
}

.epithet {
  color: var(--text);
}

.stats {
  display: flex;
  justify-content: space-between;
  margin-top: 0.45rem;
  padding-top: 0.4rem;
  font-size: 1.15rem;
  font-weight: 800;
  border-top: 1px solid color-mix(in srgb, var(--rarity) 45%, transparent);
}

.stats small,
.roll small {
  margin-left: 0.2em;
  font-family: var(--ui);
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--text-dim);
}

.note {
  margin-top: 0.35rem;
  font-size: 0.9rem;
  font-weight: 600;
  line-height: 1.25;
  color: var(--cyan);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
}

.roll {
  position: absolute;
  top: 0;
  right: 0;
  padding: 0.2rem 0.55rem 0.25rem;
  font-size: 1.5rem;
  font-weight: 900;
  line-height: 1.1;
  background: color-mix(in srgb, var(--void) 82%, transparent);
}

.hit {
  position: absolute;
  inset: 0;
}

.hit:focus-visible {
  outline-offset: -4px;
}

.shoe {
  position: absolute;
  top: 0.4rem;
  left: 0.4rem;
}

/* Narrow cards keep the name and drop the small print; the full sheet is one tap away. */
@container (max-width: 8.5rem) {
  .sponsor,
  .epithet,
  .stats {
    display: none;
  }
  .text {
    padding: 2rem 0.5rem 0.5rem;
  }
  .roll {
    font-size: 1.1rem;
  }
}
</style>
