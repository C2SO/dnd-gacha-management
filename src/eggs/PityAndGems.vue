<script setup lang="ts">
import { ref } from 'vue'
import { sfx } from '../audio/sfx'
import { PITY_LINES } from './lore'
import { useEggs } from './useEggs'

/** Two pieces of gacha furniture that have never once done anything. */
const eggs = useEggs()
const pokes = ref(0)

function beg() {
  eggs.murmur(PITY_LINES[pokes.value % PITY_LINES.length])
  pokes.value++
  sfx.deny()
}

function shop() {
  sfx.open()
  eggs.play({ id: 'shop' })
}
</script>

<template>
  <div class="extras">
    <button type="button" @click="beg">Pity <b class="num">0</b></button>
    <button type="button" @click="shop">Gems <b class="num">0</b> <i aria-hidden="true">+</i></button>
  </div>
</template>

<style scoped>
.extras {
  display: flex;
  gap: 0.6rem;
  margin-top: 0.8rem;
}

button {
  min-height: 2rem;
  padding: 0.15rem 0.7rem;
  font-size: 0.95rem;
  color: var(--text-dim);
  background: var(--plate);
  border: 1px solid var(--line-bright);
}

button:hover {
  color: var(--text);
  border-color: var(--cyan);
}

b {
  margin-left: 0.25rem;
  color: var(--text);
}

i {
  margin-left: 0.3rem;
  font-style: normal;
  font-weight: 700;
  color: var(--yellow);
}
</style>
