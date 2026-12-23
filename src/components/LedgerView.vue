<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSession } from '../composables/useSession'
import type { Draw, Unit } from '../types'
import { synergiesIn, type Synergy } from '../eggs/lore'
import { useEggs } from '../eggs/useEggs'
import AssetCard from './AssetCard.vue'
import ClassGlyph from './ClassGlyph.vue'
import UnitDetailModal from './UnitDetailModal.vue'
import VitalLine from './VitalLine.vue'

const session = useSession()
const eggs = useEggs()
const { state } = session

/** Teams first: this is where someone opening another person's save lands. */
const view = ref<'teams' | 'lost' | 'log'>('teams')
const opened = ref<{ unit: Unit; draw: Draw; holder: string } | null>(null)

const rows = computed(() =>
  [...state.draws].sort((a, b) => b.seq - a.seq).map(decorate),
)

// Rarity is read from the catalog rather than stored on the draw, so a CSV that re-grades a
// character is reflected retroactively and there is only one source of truth.
function decorate(draw: Draw) {
  const unit = session.unitById.value.get(draw.unitId)
  return {
    draw,
    unit,
    rarity: unit?.rarity ?? 0,
    playerName: session.playerById.value.get(draw.playerId)?.name ?? 'Unknown contender',
    name: unit?.name ?? `Asset #${draw.unitId}`,
    game: unit?.game ?? '',
    role: unit?.role ?? '',
    time: new Date(draw.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
  }
}

/** Pairs count however they are split up, so each side is told who has the other half. */
const pairs = computed(() => synergiesIn(session.drawnUnits.value))

const byPlayer = computed(() =>
  state.players.map((player) => {
    const all = (session.drawsByPlayer.value.get(player.id) ?? []).map(decorate)
    const lost = all.filter((row) => row.draw.lost)
    // Whoever can still fight comes first.
    const draws = [...all.filter((row) => !row.draw.lost), ...lost]
    const counts: Record<number, number> = { 3: 0, 4: 0, 5: 0 }
    for (const row of draws) counts[row.rarity] = (counts[row.rarity] ?? 0) + 1
    const synergies = pairs.value.flatMap(({ synergy, units }) => {
      const holders = units.map((u) => session.claimedBy.value.get(u.id))
      if (!holders.includes(player)) return []
      const others = [...new Set(holders.filter((h) => h && h !== player).map((h) => h!.name || 'Unnamed'))]
      return [{ synergy, units, title: others.length ? `${synergy.title}, with ${others.join(' and ')}` : synergy.title }]
    })
    return { player, draws, lost, counts, synergies }
  }),
)

const lostCount = computed(() => state.draws.filter((d) => d.lost).length)

/** The Lost view is the same teams with only the dead showing. */
const teams = computed(() =>
  view.value === 'lost'
    ? byPlayer.value.filter((t) => t.lost.length).map((t) => ({ ...t, draws: t.lost, counts: {} as Record<number, number>, synergies: [] as { synergy: Synergy; units: Unit[]; title: string }[] }))
    : byPlayer.value,
)

function noteFor({ draw, unit }: ReturnType<typeof decorate>): string {
  return [draw.lost && `Lost in round ${draw.lost}`, unit?.retired && 'Retired', draw.note].filter(Boolean).join('. ')
}

const totals = computed(() => {
  const counts: Record<number, number> = { 3: 0, 4: 0, 5: 0 }
  for (const row of rows.value) counts[row.rarity] = (counts[row.rarity] ?? 0) + 1
  return counts
})
</script>

<template>
  <section class="page">
    <header class="page-head">
      <div>
        <h1 class="page-title">Ledger</h1>
        <p class="page-sub">Who holds what, and every draw that got them there. A drawn asset never returns to the pool.</p>
      </div>
      <div class="right">
        <p class="tally">
          <span v-for="r in [5, 4, 3]" :key="r" :data-rarity="r"><b class="num">{{ totals[r] }}</b> {{ r }}★</span>
        </p>
        <div class="switch" role="group" aria-label="View">
          <button type="button" :aria-pressed="view === 'teams'" @click="view = 'teams'">Teams</button>
          <button type="button" :aria-pressed="view === 'lost'" @click="view = 'lost'">Lost <b v-if="lostCount" class="num">{{ lostCount }}</b></button>
          <button type="button" :aria-pressed="view === 'log'" @click="view = 'log'">Draw log</button>
        </div>
      </div>
    </header>

    <p v-if="view === 'lost' && !lostCount" class="none">Nobody has lost an asset yet. Open one from its team to mark it lost.</p>

    <div v-else-if="view !== 'log'" class="teams">
      <article v-for="(group, i) in teams" :key="group.player.id" class="team" :class="{ fallen: group.player.fallen }">
        <header>
          <ClassGlyph class="glyph" :name="group.player.className" />
          <div class="who">
            <h2>{{ group.player.name || 'Unnamed' }}</h2>
            <p>
              {{ group.player.className || 'No class drawn' }}
              <strong v-if="group.player.fallen">Killed in action</strong>
            </p>
            <p v-if="group.player.note" class="jotted">{{ group.player.note }}</p>
          </div>
          <VitalLine class="vital" :fallen="group.player.fallen" :offset="i" />
          <p class="tally">
            <span v-for="r in [5, 4, 3]" v-show="group.counts[r]" :key="r" :data-rarity="r"><b class="num">{{ group.counts[r] }}</b> {{ r }}★</span>
            <span v-if="group.lost.length" class="gone"><b class="num">{{ group.lost.length }}</b> lost</span>
          </p>
        </header>

        <button
          v-for="pair in group.synergies"
          :key="pair.synergy.id"
          class="synergy"
          type="button"
          title="See it again"
          @click="eggs.play({ id: 'synergy', synergy: pair.synergy, units: pair.units })"
        >
          {{ pair.title }}
        </button>

        <div v-if="group.draws.length" class="cards">
          <template v-for="row in group.draws" :key="row.draw.seq">
            <AssetCard
              v-if="row.unit"
              :class="{ lost: row.draw.lost }"
              :unit="row.unit"
              :roll="row.draw.roll || null"
              :pool-size="row.draw.poolSize || null"
              :note="noteFor(row)"
              stats
              @open="opened = { unit: row.unit, draw: row.draw, holder: row.playerName }"
            />
            <div v-else class="missing panel">{{ row.name }} is not in this catalog</div>
          </template>
        </div>
        <p v-else class="none">Fighting alone. No draws yet.</p>
      </article>
    </div>

    <p v-else-if="!state.draws.length" class="none">Nobody has drawn yet.</p>

    <div v-else class="log panel">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Contender</th>
            <th>Asset</th>
            <th>Rarity</th>
            <th>Role</th>
            <th>Banner</th>
            <th>Rolled</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.draw.seq" :data-rarity="row.rarity">
            <td class="num dim">{{ row.draw.seq }}</td>
            <td>{{ row.playerName }}</td>
            <td>
              <button v-if="row.unit" type="button" class="link" @click="opened = { unit: row.unit, draw: row.draw, holder: row.playerName }">{{ row.name }}</button>
              <template v-else>{{ row.name }}</template>
              <span class="dim">{{ row.game }}</span>
              <span v-if="row.draw.lost" class="gone"> lost in round {{ row.draw.lost }}</span>
            </td>
            <td class="rarity">{{ row.rarity ? `${row.rarity}★` : '' }}</td>
            <td class="dim">{{ row.role }}</td>
            <td class="num">{{ row.draw.bannerId }}</td>
            <td v-if="row.draw.roll" class="num">{{ row.draw.roll }}<span v-if="row.draw.poolSize" class="dim"> of {{ row.draw.poolSize }}</span></td>
            <td v-else class="dim">By hand</td>
            <td class="dim time">{{ row.time }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <UnitDetailModal
      v-if="opened"
      :unit="opened.unit"
      :roll="opened.draw.roll || null"
      :pool-size="opened.draw.poolSize || null"
      :claimed-by="opened.holder"
      @close="opened = null"
    />
  </section>
</template>

<style scoped>
.right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-3) var(--sp-5);
}

.tally {
  display: flex;
  gap: var(--sp-4);
  color: var(--text-dim);
}

.tally b {
  font-size: 1.5rem;
  color: var(--rarity);
}

.switch {
  display: flex;
  border: 1px solid var(--cyan);
}

.switch button {
  min-height: 2.75rem;
  padding: 0 1.1rem;
  font-family: var(--display);
  font-weight: 700;
  color: var(--cyan);
}

.switch [aria-pressed='true'] {
  color: var(--void);
  background: var(--cyan);
}

.teams {
  display: grid;
  gap: var(--sp-6);
}

.team > header {
  display: grid;
  grid-template-columns: auto auto minmax(2rem, 1fr) auto;
  align-items: center;
  gap: var(--sp-4);
  padding-bottom: var(--sp-3);
  margin-bottom: var(--sp-3);
  border-bottom: 1px solid var(--line-bright);
}

.glyph {
  width: 3.75rem;
  color: var(--cyan);
}

.who h2 {
  font-size: clamp(1.5rem, 3.4vw, 2.5rem);
  overflow-wrap: anywhere;
}

.who p {
  margin-top: 0.25rem;
  color: var(--text-dim);
}

.who strong {
  margin-left: 0.5rem;
  padding: 0.05rem 0.5rem;
  color: var(--white);
  background: var(--red);
}

.who .jotted {
  color: var(--text);
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.gone,
.tally .gone b {
  color: var(--red-soft);
}

.lost {
  filter: grayscale(1) brightness(0.7);
}

.fallen .glyph {
  color: var(--red);
}

.fallen .cards {
  filter: saturate(0.35);
}

.synergy {
  display: inline-block;
  margin: 0 0.5rem var(--sp-3) 0;
  padding: 0.2rem 0.7rem;
  font-family: var(--display);
  font-weight: 700;
  color: var(--void);
  background: var(--yellow);
  transition: background 0.15s;
}

.synergy:hover {
  background: var(--white);
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(12rem, 44%), 1fr));
  gap: var(--sp-4);
}

.missing {
  padding: var(--sp-4);
  color: var(--text-dim);
}

.none {
  padding: var(--sp-4) 0;
  font-size: 1.1rem;
  color: var(--text-dim);
}

.log {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: 0.65rem 0.9rem;
  text-align: left;
  border-bottom: 1px solid var(--line);
}

th {
  font-weight: 600;
  color: var(--cyan);
  white-space: nowrap;
}

tbody tr:hover {
  background: var(--plate-lit);
}

.link {
  margin-right: 0.6rem;
  font-weight: 600;
}

.link:hover {
  color: var(--cyan);
  text-decoration: underline;
}

.rarity {
  font-family: var(--display);
  font-weight: 800;
  color: var(--rarity);
}

.dim {
  color: var(--text-dim);
}

.time {
  white-space: nowrap;
}

@media (max-width: 860px) {
  .team > header {
    grid-template-columns: auto 1fr;
  }
  .team .vital {
    display: none;
  }
  .team .tally {
    grid-column: 1 / -1;
  }
  .cards {
    gap: 0.6rem;
  }
}
</style>
