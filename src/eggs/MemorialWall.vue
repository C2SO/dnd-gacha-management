<script setup lang="ts">
import { onMounted } from 'vue'
import { sfx } from '../audio/sfx'
import OverlayShell from '../components/OverlayShell.vue'
import { useSession } from '../composables/useSession'
import { PAST_SEASONS } from './lore'

defineEmits<{ close: [] }>()
const { state } = useSession()
onMounted(sfx.open)
</script>

<template>
  <OverlayShell label="In loving memory" :z="95" @close="$emit('close')">
    <div class="wall">
      <header>
        <h2>In loving memory</h2>
        <button class="btn btn-sm" type="button" @click="$emit('close')">Pay respects</button>
      </header>

      <section class="now">
        <h3>Season 41</h3>
        <ul>
          <li v-for="p in state.players" :key="p.id" :class="{ dead: p.fallen }">
            <b>{{ p.name || 'Unnamed' }}</b>
            <span>{{ p.fallen ? 'It was inevitable' : 'Pre-engraved to save time' }}</span>
          </li>
        </ul>
      </section>

      <section v-for="s in PAST_SEASONS" :key="s.season">
        <h3>Season {{ s.season }} <small>Cause: {{ s.cause }}</small></h3>
        <ul>
          <li v-for="name in s.names" :key="name" class="dead"><b>{{ name }}</b></li>
        </ul>
      </section>
      <p class="end">Seasons 1 to 35 are on the back of the wall. There is a queue.</p>
    </div>
  </OverlayShell>
</template>

<style scoped>
.wall {
  width: min(62rem, 100%);
  max-height: 100%;
  overflow-y: auto;
  padding: var(--sp-5);
  background:
    repeating-linear-gradient(0deg, transparent 0 5.9rem, rgba(0, 0, 0, 0.5) 5.9rem 6rem),
    linear-gradient(160deg, #1a2233, #0b101c);
  border: 1px solid var(--line-bright);
}

header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-4);
}

h2 {
  font-size: clamp(2rem, 5vw, 3.6rem);
  font-weight: 900;
}

h3 {
  margin: var(--sp-5) 0 var(--sp-3);
  font-size: 1.35rem;
  color: var(--text-dim);
}

h3 small {
  margin-left: 0.6rem;
  font-family: var(--ui);
  font-size: 1rem;
  font-weight: 500;
}

ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(13rem, 100%), 1fr));
  gap: 0.7rem;
}

li {
  padding: 0.8rem 1rem;
  background: rgba(0, 0, 0, 0.32);
  box-shadow:
    inset 0 2px 5px rgba(0, 0, 0, 0.75),
    0 1px 0 rgba(255, 255, 255, 0.08);
}

li b {
  display: block;
  font-family: var(--display);
  font-size: 1.2rem;
  color: #8894a8;
  text-shadow: 0 -1px 0 #000;
  overflow-wrap: anywhere;
}

.now h3 {
  color: var(--red-soft);
}

.now li {
  box-shadow: inset 0 0 0 1px var(--red);
}

.now li b {
  color: var(--text);
}

.now li.dead b {
  color: var(--red);
  text-decoration: line-through;
}

.now span,
.end {
  color: var(--text-dim);
}

.end {
  margin-top: var(--sp-5);
}
</style>
