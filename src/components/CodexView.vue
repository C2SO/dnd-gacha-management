<script setup lang="ts">
import { computed, ref } from 'vue'
import AssetCard from './AssetCard.vue'
import UnitDetailModal from './UnitDetailModal.vue'
import { useSession } from '../composables/useSession'
import type { Unit } from '../types'

const session = useSession()
const { state } = session

const query = ref('')
const bannerFilter = ref<number | 'all'>('all')
const rarityFilter = ref<number | 'all'>('all')
const gameFilter = ref<string>('all')
const roleFilter = ref<string>('all')
const statusFilter = ref<'all' | 'available' | 'claimed' | 'retired'>('all')
const selected = ref<Unit | null>(null)

/** Undrawn assets stay blueprints until someone brings them into the arena, or asks nicely. */
const fullColor = ref(false)

const games = computed(() => [...new Set(state.catalog.map((u) => u.game))].filter(Boolean).sort())
const roles = computed(() => [...new Set(state.catalog.map((u) => u.role))].filter(Boolean).sort())

/**
 * What the tile leads with. Retirement only ever happens to a unit somebody already summoned,
 * so the claim is the more useful headline — `unit.retired` is surfaced alongside it rather
 * than replacing it, and the retired *filter* below keys off the flag directly.
 */
function statusOf(unit: Unit): 'available' | 'claimed' | 'retired' {
  if (session.claimedBy.value.has(unit.id)) return 'claimed'
  return unit.retired ? 'retired' : 'available'
}

function matchesStatus(unit: Unit, filter: typeof statusFilter.value): boolean {
  switch (filter) {
    case 'all':
      return true
    case 'retired':
      return !!unit.retired
    case 'claimed':
      return session.claimedBy.value.has(unit.id)
    case 'available':
      return !session.claimedBy.value.has(unit.id) && !unit.retired
  }
}

const filtered = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return state.catalog.filter((unit) => {
    if (bannerFilter.value !== 'all' && unit.bannerId !== bannerFilter.value) return false
    if (rarityFilter.value !== 'all' && unit.rarity !== rarityFilter.value) return false
    if (gameFilter.value !== 'all' && unit.game !== gameFilter.value) return false
    if (roleFilter.value !== 'all' && unit.role !== roleFilter.value) return false
    if (!matchesStatus(unit, statusFilter.value)) return false
    if (!needle) return true
    return (
      unit.name.toLowerCase().includes(needle) ||
      unit.game.toLowerCase().includes(needle) ||
      unit.role.toLowerCase().includes(needle)
    )
  })
})

// `retired` overlaps `claimed` by design — a retired unit is one somebody already holds.
const summary = computed(() => ({
  available: state.catalog.filter((u) => matchesStatus(u, 'available')).length,
  claimed: state.catalog.filter((u) => matchesStatus(u, 'claimed')).length,
  retired: state.catalog.filter((u) => matchesStatus(u, 'retired')).length,
}))

function reset() {
  query.value = ''
  bannerFilter.value = 'all'
  rarityFilter.value = 'all'
  gameFilter.value = 'all'
  roleFilter.value = 'all'
  statusFilter.value = 'all'
}

function noteFor(unit: Unit): string {
  const holder = session.claimedBy.value.get(unit.id)?.name
  if (holder === undefined) return unit.retired ? 'Retired' : ''
  const lost = session.drawByUnit.value.get(unit.id)?.lost
  return [holder || 'Unnamed', lost && 'lost', unit.retired && 'retired'].filter(Boolean).join(', ')
}
</script>

<template>
  <section class="page">
    <header class="page-head">
      <div>
        <h1 class="page-title">Codex</h1>
        <p class="page-sub">
          Every asset the sponsors have on file. The ones still up for draw are blueprints; the ones
          in color already belong to someone.
        </p>
      </div>
      <dl class="totals">
        <div><dd class="num">{{ summary.available }}</dd><dt>up for draw</dt></div>
        <div><dd class="num">{{ summary.claimed }}</dd><dt>claimed</dt></div>
        <div v-if="summary.retired"><dd class="num">{{ summary.retired }}</dd><dt>retired</dt></div>
      </dl>
    </header>

    <div class="filters panel">
      <input v-model="query" type="search" placeholder="Search name, sponsor or role" aria-label="Search codex" />

      <select v-model="statusFilter" aria-label="Status">
        <option value="all">Any status</option>
        <option value="available">Up for draw</option>
        <option value="claimed">Claimed</option>
        <option value="retired">Retired</option>
      </select>

      <select v-model="bannerFilter" aria-label="Banner">
        <option value="all">Any banner</option>
        <option v-for="b in session.banners.value" :key="b.id" :value="b.id">{{ b.name }}</option>
      </select>

      <select v-model="rarityFilter" aria-label="Rarity">
        <option value="all">Any rarity</option>
        <option :value="5">5★</option>
        <option :value="4">4★</option>
        <option :value="3">3★</option>
      </select>

      <select v-model="gameFilter" aria-label="Sponsor">
        <option value="all">Any sponsor</option>
        <option v-for="game in games" :key="game" :value="game">{{ game }}</option>
      </select>

      <select v-model="roleFilter" aria-label="Role">
        <option value="all">Any role</option>
        <option v-for="role in roles" :key="role" :value="role">{{ role }}</option>
      </select>

      <button class="btn" type="button" @click="reset">Reset</button>
    </div>

    <div class="tools">
      <p aria-live="polite">{{ filtered.length }} of {{ state.catalog.length }} shown</p>
      <button class="btn btn-sm" type="button" :aria-pressed="fullColor" @click="fullColor = !fullColor">
        {{ fullColor ? 'Back to blueprints' : 'Show all in color' }}
      </button>
    </div>

    <div class="grid">
      <AssetCard
        v-for="unit in filtered"
        :key="unit.id"
        class="tile"
        :unit="unit"
        :look="fullColor || statusOf(unit) !== 'available' ? 'color' : 'blueprint'"
        :note="noteFor(unit)"
        @open="selected = unit"
      />
    </div>

    <p v-if="!filtered.length" class="empty">No assets match those filters.</p>

    <UnitDetailModal
      v-if="selected"
      :unit="selected"
      :claimed-by="session.claimedBy.value.get(selected.id)?.name ?? null"
      @close="selected = null"
    />
  </section>
</template>

<style scoped>
.totals {
  display: flex;
  gap: var(--sp-5);
}

.totals dd {
  font-size: 2.75rem;
  font-weight: 900;
  line-height: 0.9;
}

.totals dt {
  color: var(--text-dim);
}

.filters {
  position: sticky;
  top: var(--head-h);
  z-index: 4;
  display: grid;
  grid-template-columns: minmax(12rem, 2fr) repeat(5, minmax(7.5rem, 1fr)) auto;
  gap: var(--sp-2);
  padding: var(--sp-3);
}

.filters > * {
  min-width: 0;
}

.tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: var(--sp-4) 0;
  color: var(--text-dim);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(11.5rem, 44%), 1fr));
  gap: var(--sp-4);
}

/* Ninety filtered portraits is a lot of paint; skip the ones nobody is looking at. */
.tile {
  content-visibility: auto;
  contain-intrinsic-size: auto 12rem auto 19rem;
}

.empty {
  padding: 4rem 0;
  font-size: 1.25rem;
  text-align: center;
  color: var(--text-dim);
}

@media (max-width: 1080px) {
  .filters {
    position: static;
    grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
  }
  .filters input {
    grid-column: 1 / -1;
  }
}

@media (max-width: 860px) {
  .grid {
    gap: 0.6rem;
  }
}
</style>
