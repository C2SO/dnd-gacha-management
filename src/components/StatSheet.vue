<script setup lang="ts">
import { computed } from 'vue'
import type { Unit } from '../types'
import { ABILITIES } from '../types'
import { abilityBlocks, attackProfile, damageLine } from '../utils/unitPresentation'

/** Everything needed to run an asset at the table. Shared so no two places can disagree. */
const props = defineProps<{ unit: Unit }>()

const profile = computed(() => attackProfile(props.unit))
const damage = computed(() => damageLine(props.unit))
const blocks = computed(() => abilityBlocks(props.unit))
const proficient = computed(() => new Set(props.unit.saveProficient))
</script>

<template>
  <div class="sheet">
    <dl class="stats">
      <div>
        <dt>Hit points</dt>
        <dd class="num">{{ unit.hp || '—' }}</dd>
        <dd class="sub">{{ unit.hpFormula || '—' }}</dd>
      </div>
      <div>
        <dt>Armor</dt>
        <dd class="num">{{ unit.ac || '—' }}</dd>
        <dd class="sub">Speed {{ unit.speed || '—' }}</dd>
      </div>
      <div>
        <dt>To hit</dt>
        <dd class="num">+{{ unit.attackBonus || '0' }}</dd>
        <dd class="sub">{{ damage || '—' }}</dd>
      </div>
    </dl>

    <div class="saves">
      <div class="save-row">
        <div v-for="ability in ABILITIES" :key="ability" class="save" :class="{ prof: proficient.has(ability) }">
          <span>{{ ability }}</span>
          <strong class="num">{{ unit.saveMods[ability] || '—' }}</strong>
        </div>
      </div>
      <p v-if="unit.saves" class="sub">Saves: {{ unit.saves }}</p>
    </div>

    <p v-if="profile" class="profile">{{ profile }}</p>

    <section v-for="block in blocks" :key="block.label + block.head" :class="{ feature: block.feature }">
      <h4>{{ block.label }}</h4>
      <p>
        <strong v-if="block.head">{{ block.head }}.</strong>
        {{ block.body }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.sheet {
  display: grid;
  gap: var(--sp-4);
}

.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  border: 1px solid color-mix(in srgb, var(--rarity) 45%, transparent);
  background: var(--well);
}

.stats > div {
  min-width: 0;
  padding: var(--sp-3);
  border-right: 1px solid color-mix(in srgb, var(--rarity) 30%, transparent);
}

.stats > div:last-child {
  border-right: 0;
}

dt,
.sub {
  font-size: 0.875rem;
  color: var(--text-dim);
}

dd.num {
  font-size: 2.1rem;
  font-weight: 800;
  line-height: 1.05;
}

.save-row {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 4px;
  margin-bottom: var(--sp-2);
}

.save {
  display: grid;
  justify-items: center;
  padding: 0.35rem 0;
  font-size: 0.875rem;
  color: var(--text-dim);
  background: var(--well);
  border-bottom: 2px solid transparent;
}

.save strong {
  font-size: 1.1rem;
  color: var(--text);
}

.save.prof {
  border-color: var(--rarity);
}

.save.prof strong {
  color: var(--rarity);
}

.profile {
  color: var(--text-dim);
}

section p {
  white-space: pre-line;
  text-wrap: pretty;
}

h4 {
  margin-bottom: 0.3rem;
  font-size: 1rem;
  color: var(--cyan);
}

.feature {
  padding: var(--sp-3) var(--sp-4);
  background: color-mix(in srgb, var(--rarity) 13%, transparent);
  border-left: 4px solid var(--rarity);
}

.feature h4 {
  color: var(--rarity);
}
</style>
