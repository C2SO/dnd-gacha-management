<script setup lang="ts">
import { onMounted } from 'vue'
import { sfx } from '../audio/sfx'
import OverlayShell from '../components/OverlayShell.vue'

defineEmits<{ close: [] }>()
onMounted(sfx.synergy)

const CLAUSES = [
  ['Eligibility', 'You are eligible. You have always been eligible.'],
  ['Even Odds', 'Each asset is equally likely to be drawn. Each contender is equally likely to require a mop.'],
  ['Safety', 'This section intentionally left blank.'],
  ['Prizes', 'The winner receives whatever is left of the prize pool, the arena, and the other contenders.'],
  ['Withdrawal', 'Contenders may withdraw at any time by asking the door. The door has never answered.'],
  ['Likeness', 'We own your face. If separated from your face, please hand it to a steward.'],
  ['Cheat codes', 'Entering a cheat code constitutes acceptance of these terms. Thank you for accepting these terms.'],
  ['Survivors', 'In the event of survivors, see section 3.'],
]
</script>

<template>
  <OverlayShell label="Terms and conditions" :z="95" @close="$emit('close')">
    <div class="terms">
      <h2>Terms and conditions of entry</h2>
      <p class="lead">You found the version we don’t show people.</p>
      <ol>
        <li v-for="[title, body] in CLAUSES" :key="title"><b>{{ title }}.</b> {{ body }}</li>
      </ol>
      <div class="stack">
        <button class="btn btn-primary" type="button" @click="$emit('close')">I accept</button>
        <button class="btn" type="button" @click="$emit('close')">I also accept</button>
      </div>
    </div>
  </OverlayShell>
</template>

<style scoped>
.terms {
  width: min(44rem, 100%);
  max-height: 100%;
  overflow-y: auto;
  padding: var(--sp-6);
  background: var(--plate-solid);
  border: 1px solid var(--yellow);
}

h2 {
  font-size: clamp(1.8rem, 4.4vw, 3rem);
}

.lead {
  margin: var(--sp-3) 0 var(--sp-4);
  font-size: 1.15rem;
  color: var(--red-soft);
}

ol {
  display: grid;
  gap: 0.7rem;
  margin-bottom: var(--sp-5);
  padding-left: 1.5rem;
  list-style: decimal;
}

li::marker {
  color: var(--yellow);
  font-weight: 700;
}
</style>
