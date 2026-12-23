<script setup lang="ts">
import { computed, ref } from 'vue'
import { sfx } from '../audio/sfx'
import { useAnnouncer } from '../composables/useAnnouncer'
import { useSession } from '../composables/useSession'
import { useCelebrations } from '../eggs/useCelebrations'
import { useEggs } from '../eggs/useEggs'
import type { Unit } from '../types'

/**
 * The DM's way around the dice: hands any asset to anyone. It only lists what has been typed, so
 * it can be used on the big screen without reading the roster out to the room.
 */
const emit = defineEmits<{ done: [title: string, line: string] }>()
const session = useSession()
const announcer = useAnnouncer()
const celebrations = useCelebrations()
const eggs = useEggs()

const playerId = ref(session.state.players[0]?.id ?? '')
const player = computed(() => session.playerById.value.get(playerId.value) ?? session.state.players[0])
const query = ref('')

/** Accents are optional, so "skadi" finds Skaði. */
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/ð/gi, 'd').toLowerCase()

const LIMIT = 6
const matches = computed(() => {
  const needle = fold(query.value.trim())
  if (needle.length < 2) return []
  const starts = (u: Unit) => (fold(u.name).startsWith(needle) ? 0 : 1)
  return session.state.catalog
    .filter((u) => fold(u.name).includes(needle) && (!u.retired || session.drawByUnit.value.has(u.id)))
    .sort((a, b) => starts(a) - starts(b) || a.name.localeCompare(b.name))
})

const bannerOf = (unit: Unit) => session.banners.value.find((b) => b.id === unit.bannerId)?.name ?? `Banner ${unit.bannerId}`

function give(unit: Unit) {
  const to = player.value
  if (!to) return
  const from = session.claimedBy.value.get(unit.id)
  const celebrate = celebrations.snapshot()
  if (!session.assignAsset(unit.id, to.id)) return
  sfx.lock(2)
  query.value = ''
  const name = to.name || 'Unnamed'
  emit('done', `${unit.name} now fights for ${name}`, from ? `Moved from ${from.name || 'Unnamed'}, notes and all.` : `Taken off ${bannerOf(unit)} without a roll.`)
  if (celebrate()) void eggs.quiet().then(() => announcer.cue('full'))
}
</script>

<template>
  <div class="panel assign">
    <div class="about">
      <h2>Assign an asset</h2>
      <p>Gives anyone any asset without a roll, or moves one that is already taken. Nothing is listed until you type.</p>
    </div>

    <div class="form">
      <label>
        <span>To</span>
        <select v-model="playerId">
          <option v-for="p in session.state.players" :key="p.id" :value="p.id">{{ p.name || 'Unnamed' }}</option>
        </select>
      </label>
      <label>
        <span>Asset</span>
        <input v-model="query" type="search" autocomplete="off" placeholder="Two letters or more" />
      </label>
    </div>

    <ul v-if="matches.length">
      <li v-for="unit in matches.slice(0, LIMIT)" :key="unit.id">
        <div>
          <b>{{ unit.name }}</b>
          <span>{{ session.claimedBy.value.get(unit.id) ? `Fights for ${session.claimedBy.value.get(unit.id)?.name || 'Unnamed'}` : `On ${bannerOf(unit)}` }}</span>
        </div>
        <button class="btn btn-sm" type="button" :disabled="session.claimedBy.value.get(unit.id)?.id === player?.id" @click="give(unit)">
          {{ session.claimedBy.value.get(unit.id)?.id === player?.id ? 'Already theirs' : `Give to ${player?.name || 'Unnamed'}` }}
        </button>
      </li>
    </ul>
    <p v-if="matches.length > LIMIT" class="more">{{ matches.length - LIMIT }} more. Keep typing.</p>
    <p v-else-if="query.trim().length > 1 && !matches.length" class="more">Nobody by that name.</p>
  </div>
</template>

<style scoped>
.assign {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--sp-4) var(--sp-6);
  align-items: center;
  padding: var(--sp-5);
  margin-bottom: var(--sp-4);
}

h2 {
  margin-bottom: 0.4rem;
  font-size: 1.6rem;
}

.about p,
.more {
  color: var(--text-dim);
  text-wrap: pretty;
}

.form {
  display: grid;
  grid-template-columns: minmax(7rem, 1fr) 2fr;
  gap: var(--sp-3);
}

label {
  display: grid;
  gap: 0.35rem;
  min-width: 0;
  font-weight: 600;
  color: var(--cyan);
}

select,
input {
  width: 100%;
  min-width: 0;
}

ul,
.more {
  grid-column: 1 / -1;
}

li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-4);
  padding: 0.6rem 0;
  border-top: 1px solid var(--line);
}

li div {
  min-width: 0;
}

li b {
  display: block;
  font-family: var(--display);
  overflow-wrap: anywhere;
}

li span {
  color: var(--text-dim);
}

li .btn {
  flex: none;
  max-width: 50%;
}

@media (max-width: 860px) {
  .assign {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
