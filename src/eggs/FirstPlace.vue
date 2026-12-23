<script setup lang="ts">
import { onMounted } from 'vue'
import type { Rgb } from '../arena/moods'
import { rain } from '../arena/useArena'
import { sfx } from '../audio/sfx'
import OverlayShell from '../components/OverlayShell.vue'
import FigureArt from '../components/FigureArt.vue'
import type { EggScene } from './useEggs'

defineProps<{ scene: Extract<EggScene, { id: 'first-place' }> }>()
defineEmits<{ close: [] }>()

const CONFETTI: Rgb[] = [[1, 0.5, 0.75], [1, 0.85, 0.3], [0.4, 0.9, 1], [0.6, 1, 0.5]]

onMounted(() => {
  sfx.fanfare()
  rain(CONFETTI, 320)
})
</script>

<template>
  <OverlayShell label="Haru Urara wins" :z="95" backdrop="clear" @close="$emit('close')">
    <div class="podium" @click="$emit('close')">
      <span class="first num" aria-hidden="true">1st</span>
      <div class="art"><FigureArt :unit="scene.unit" alt="Haru Urara, arm raised in victory" /></div>
      <div class="text">
        <h2>Haru Urara wins!</h2>
        <p>One hundred and thirteen races. One hundred and thirteen losses. Then you drew her, and the whole Thunderdome stood up.</p>
        <button class="btn btn-primary" type="button">Bestest prize</button>
      </div>
    </div>
  </OverlayShell>
</template>

<style scoped>
.podium {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: center;
  min-height: 100%;
  overflow: hidden;
  background: radial-gradient(circle at 34% 50%, rgba(214, 70, 138, 0.93), rgba(44, 4, 30, 0.95) 66%);
}

.first {
  position: absolute;
  left: 2%;
  top: 50%;
  font-size: min(48vw, 82vh);
  font-weight: 900;
  line-height: 0.8;
  color: rgba(255, 190, 220, 0.3);
  transform: translateY(-50%) rotate(-6deg);
}

.art {
  height: 92vh;
  animation: leap 0.8s var(--out) both;
}

@keyframes leap {
  from {
    transform: translateY(60%) rotate(-8deg);
  }
}

.text {
  position: relative;
  padding: var(--gutter);
}

h2 {
  font-size: clamp(2.6rem, 7vw, 6.5rem);
  font-weight: 900;
}

p {
  max-width: 32rem;
  margin: var(--sp-4) 0 var(--sp-5);
  font-size: 1.3rem;
  font-weight: 600;
  text-wrap: pretty;
}

@media (max-width: 720px) {
  .podium {
    grid-template-columns: 1fr;
    align-content: end;
  }
  .art {
    height: 56vh;
  }
}
</style>
