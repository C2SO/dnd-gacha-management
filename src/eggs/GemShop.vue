<script setup lang="ts">
import { ref } from 'vue'
import { sfx } from '../audio/sfx'
import OverlayShell from '../components/OverlayShell.vue'

defineEmits<{ close: [] }>()

/** Nothing here costs money, takes money, or knows what money is. */
const PACKS = [
  { name: 'Handful of gems', price: '1 good knee', perk: 'Gems do nothing' },
  { name: 'Sack of gems', price: 'Your middle name', perk: 'Best value! Still nothing' },
  { name: 'Hoard of gems', price: 'A dragon’s goodwill', perk: 'The dragon will want these back' },
  { name: 'Monthly pass', price: '30 days of your life', perk: 'Deducted from the end' },
]
const REFUSALS = [
  'Purchase declined by your sponsor.',
  'Purchase declined by your cleric.',
  'Purchase declined. The dice are not for sale, and neither are we. We are, but not to you.',
  'You have been charged nothing and received nothing. Even odds.',
  'Sold out. It was sold out when we put it up.',
  'Please stop. The gems are glass. The shopkeeper is also glass.',
]
const message = ref('')
let attempts = 0

function buy() {
  sfx.register()
  setTimeout(sfx.deny, 380)
  message.value = REFUSALS[attempts++ % REFUSALS.length]
}
</script>

<template>
  <OverlayShell label="Gem shop" :z="95" @close="$emit('close')">
    <div class="shop">
      <header>
        <h2>Gem shop</h2>
        <button class="btn btn-sm" type="button" @click="$emit('close')">Leave</button>
      </header>
      <p class="pitch">Limited time! (All time is limited.)</p>
      <ul>
        <li v-for="(pack, i) in PACKS" :key="pack.name">
          <svg viewBox="0 0 80 60" aria-hidden="true">
            <path v-for="n in i + 1" :key="n" :transform="`translate(${40 + (n - (i + 2) / 2) * 15} ${34 - (n % 2) * 6})`" d="M-13-7-7-15H7l6 8L0 14zM-13-7h26M-5-7 0 14 5-7M-7-15l2 8 5-8 5 8 2-8" />
          </svg>
          <b>{{ pack.name }}</b>
          <span>{{ pack.perk }}</span>
          <button class="btn btn-primary" type="button" @click="buy">{{ pack.price }}</button>
        </li>
      </ul>
      <p class="result" role="status">{{ message }}</p>
    </div>
  </OverlayShell>
</template>

<style scoped>
.shop {
  width: min(60rem, 100%);
  max-height: 100%;
  overflow-y: auto;
  padding: var(--sp-5);
  background: var(--plate-solid);
  border: 1px solid var(--cyan);
}

header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

h2 {
  font-size: clamp(2rem, 5vw, 3.6rem);
  font-weight: 900;
}

.pitch {
  margin: 0.5rem 0 var(--sp-4);
  font-size: 1.1rem;
  color: var(--yellow);
}

ul {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(12rem, 100%), 1fr));
  gap: var(--sp-3);
}

li {
  display: grid;
  grid-template-rows: auto auto 1fr auto;
  gap: 0.4rem;
  padding: var(--sp-4);
  text-align: center;
  background: var(--plate-lit);
  border: 1px solid var(--line-bright);
}

svg {
  height: 5.5rem;
  margin: 0 auto;
  fill: rgba(95, 227, 255, 0.22);
  stroke: var(--cyan);
  stroke-width: 1.4;
  stroke-linejoin: round;
}

li b {
  font-family: var(--display);
  font-size: 1.2rem;
}

li span {
  color: var(--text-dim);
}

.result {
  min-height: 1.6rem;
  margin-top: var(--sp-4);
  font-size: 1.15rem;
  font-weight: 600;
  text-align: center;
  color: var(--red-soft);
}
</style>
