<script setup lang="ts">
import { onMounted } from 'vue'
import { sfx } from '../audio/sfx'
import OverlayShell from '../components/OverlayShell.vue'
import type { EggScene } from './useEggs'

defineProps<{ scene: Extract<EggScene, { id: 'off-air' }> }>()
defineEmits<{ close: [] }>()

const BARS = ['#c8c8c8', '#c8c81e', '#1ec8c8', '#1ec81e', '#c81ec8', '#c81e1e', '#1e1ec8']
onMounted(sfx.offAir)
</script>

<template>
  <OverlayShell label="Off air" :z="95" backdrop="solid" @close="$emit('close')">
    <div class="card" @click="$emit('close')">
      <div class="bars" aria-hidden="true"><i v-for="bar in BARS" :key="bar" :style="{ background: bar }"></i></div>
      <div class="note">
        <h2>{{ scene.banner.name }} is off the air</h2>
        <p>Every last asset has been drawn. The camera crew has gone home. The lights are on a timer.</p>
        <button class="btn btn-primary" type="button">Change the channel</button>
      </div>
      <p class="clock num" aria-hidden="true">NO SIGNAL</p>
    </div>
  </OverlayShell>
</template>

<style scoped>
.card {
  position: relative;
  display: grid;
  place-items: center;
  height: 100%;
  overflow: hidden;
}

.bars {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  animation: roll 7s steps(40) infinite;
}

@keyframes roll {
  0%,
  88%,
  100% {
    transform: none;
  }
  91% {
    transform: translateY(-9%) skewX(3deg);
  }
  95% {
    transform: translateY(4%) skewX(-2deg);
  }
}

.note {
  position: relative;
  width: min(44rem, 92vw);
  padding: var(--sp-6);
  text-align: center;
  background: var(--void);
}

h2 {
  font-size: clamp(2rem, 5vw, 3.8rem);
  font-weight: 900;
}

.note p {
  margin: var(--sp-4) 0;
  font-size: 1.2rem;
  color: var(--text-dim);
  text-wrap: balance;
}

.clock {
  position: absolute;
  right: 4%;
  bottom: 5%;
  padding: 0.2rem 0.8rem;
  font-size: 1.6rem;
  font-weight: 900;
  background: var(--void);
}
</style>
