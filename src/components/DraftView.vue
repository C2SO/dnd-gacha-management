<script setup lang="ts">
import { computed } from 'vue'
import type { Player } from '../types'
import { useAnnouncer } from '../composables/useAnnouncer'
import { useNav } from '../composables/useNav'
import { useSession } from '../composables/useSession'
import { MAX_PLAYERS } from '../data/defaults'
import { MOODS } from '../arena/moods'
import { setSceneMood } from '../arena/useArena'
import { sfx } from '../audio/sfx'
import ClassGlyph from './ClassGlyph.vue'
import ContenderCard from './ContenderCard.vue'

const session = useSession()
const { state } = session
const announcer = useAnnouncer()
const nav = useNav()

const remaining = computed(() => session.remainingClasses.value.length)
const unassigned = computed(() => state.players.filter((p) => !p.className).length)
const canAddPlayer = computed(() => state.players.length < MAX_PLAYERS)

/** The whole deck and where each class ended up. Burned ones are held by nobody and never return. */
const deck = computed(() => {
  const holders = new Map(state.players.filter((p) => p.className).map((p) => [p.className!, p.name || 'Unnamed']))
  const dealt = new Set(state.dealtClasses)
  return state.settings.classes.map((name) => ({
    name,
    holder: holders.get(name) ?? null,
    state: holders.has(name) ? 'held' : dealt.has(name) ? 'burned' : 'ready',
  }))
})

function dealAll() {
  session.drawAllUnassignedClasses()
  announcer.cue('class')
}

function toggleBurned(name: string) {
  sfx.select()
  session.toggleBurned(name)
}

let calm: ReturnType<typeof setTimeout> | undefined
function toggleFallen(player: Player) {
  session.toggleFallen(player.id)
  announcer.cue(player.fallen ? 'death' : 'revive', player.name)
  if (!player.fallen) return sfx.revive()
  sfx.death()
  setSceneMood(MOODS.death, 6)
  clearTimeout(calm)
  calm = setTimeout(() => setSceneMood(null), 2600)
}
</script>

<template>
  <section class="page">
    <header class="page-head">
      <div>
        <h1 class="page-title">Draft</h1>
        <p class="page-sub">
          Classes are dealt from a deck of {{ state.settings.classes.length }} and never shuffled
          back. Redrawing burns the class you were holding and deals you the next one, so no
          class is dealt twice. You can also set one by hand, or burn one straight from the deck below.
        </p>
      </div>
      <div class="stack">
        <button class="btn" type="button" :disabled="!canAddPlayer" @click="session.addPlayer()">Add contender</button>
        <button class="btn btn-danger" type="button" :disabled="unassigned === state.players.length" @click="session.clearClasses()">
          Clear classes
        </button>
        <button v-if="unassigned" class="btn btn-primary" type="button" :disabled="!remaining" @click="dealAll">Draw all unassigned</button>
        <button v-else class="btn btn-primary" type="button" @click="nav.go('summon')">Go to the summon</button>
      </div>
    </header>

    <div class="crew">
      <ContenderCard
        v-for="(player, i) in state.players"
        :key="player.id"
        :player="player"
        :pool="state.settings.classes"
        :deck="deck"
        :index="i"
        :can-remove="session.canRemovePlayer(player.id)"
        :can-draw="remaining > 0"
        @rename="session.renamePlayer(player.id, $event)"
        @note="session.setNote(player, $event)"
        @assign="(className, burn) => session.setClass(player.id, className, burn)"
        @draw="session.drawClass(player.id)"
        @remove="session.removePlayer(player.id)"
        @fall="toggleFallen(player)"
      />
    </div>
    <p v-if="!canAddPlayer" class="note">Capped at {{ MAX_PLAYERS }} contenders, one per class.</p>

    <h2 class="deck-title">
      The deck
      <small>{{ remaining ? `${remaining} left to deal` : 'Empty: every class has been dealt' }}</small>
    </h2>
    <ul class="deck">
      <li v-for="card in deck" :key="card.name" :class="card.state">
        <ClassGlyph :name="card.name" />
        <b>{{ card.name }}</b>
        <span>{{ card.holder ?? (card.state === 'burned' ? 'Burned' : 'In the deck') }}</span>
        <button v-if="card.state !== 'held'" type="button" :aria-label="`${card.state === 'burned' ? 'Put back' : 'Burn'} ${card.name}`" @click="toggleBurned(card.name)">
          {{ card.state === 'burned' ? 'Put back' : 'Burn' }}
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.crew {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(17.5rem, 100%), 1fr));
  gap: var(--sp-4);
}

.note {
  margin-top: var(--sp-3);
  color: var(--warn);
}

.deck-title {
  display: flex;
  align-items: baseline;
  gap: var(--sp-3);
  margin: var(--sp-6) 0 var(--sp-3);
  font-size: 1.6rem;
}

.deck-title small {
  font-family: var(--ui);
  font-size: 1rem;
  font-weight: 500;
  color: var(--text-dim);
}

.deck {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8.4rem, 1fr));
  gap: 0.6rem;
}

.deck li {
  position: relative;
  display: grid;
  justify-items: center;
  padding: 0.9rem 0.5rem 0.7rem;
  text-align: center;
  background: var(--plate);
  border: 1px solid var(--line-bright);
}

.deck svg {
  width: 3rem;
  margin-bottom: 0.5rem;
  color: var(--cyan);
}

.deck b {
  font-family: var(--display);
  font-size: 1.05rem;
  line-height: 1.1;
}

.deck span {
  max-width: 100%;
  font-size: 0.9rem;
  color: var(--text-dim);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.deck button {
  min-height: 2rem;
  margin-top: 0.4rem;
  padding: 0 0.8rem;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--red-soft);
  border: 1px solid color-mix(in srgb, var(--red) 45%, transparent);
}

.deck .burned button {
  color: var(--cyan);
  border-color: var(--line-bright);
}

.deck button:hover {
  color: var(--void);
  background: var(--red-soft);
}

.deck .burned button:hover {
  background: var(--cyan);
}

.held {
  color: var(--void);
  background: var(--cyan) !important;
}

.held svg,
.held span {
  color: var(--void);
}

.held span {
  font-weight: 600;
}

.burned {
  border-color: color-mix(in srgb, var(--red) 55%, transparent) !important;
}

.burned svg {
  color: var(--red);
  opacity: 0.45;
}

.burned b {
  color: var(--text-dim);
  text-decoration: line-through;
  text-decoration-color: var(--red);
  text-decoration-thickness: 2px;
}

.burned span {
  color: var(--red-soft);
}
</style>
