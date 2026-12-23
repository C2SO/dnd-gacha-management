<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { sfx } from '../audio/sfx'
import FigureArt from '../components/FigureArt.vue'
import { reducedMotion } from '../utils/motion'
import type { EggScene } from './useEggs'

/** Plays over the results without blocking them. You cannot stop them anyway. */
const props = defineProps<{ scene: Extract<EggScene, { id: 'stampede' }> }>()
const emit = defineEmits<{ close: [] }>()

const field = Array.from({ length: 12 }, (_, i) => ({
  unit: props.scene.units[i % props.scene.units.length],
  delay: Math.random() * 1.3,
  duration: 1.35 + Math.random() * 0.7,
  scale: 0.62 + Math.random() * 0.5,
  drop: Math.random() * 12,
}))
let done: ReturnType<typeof setTimeout> | undefined

onMounted(() => {
  sfx.gallop()
  done = setTimeout(() => emit('close'), reducedMotion() ? 1800 : 3500)
})
onBeforeUnmount(() => clearTimeout(done))
</script>

<template>
  <Teleport to="body">
    <div class="stampede" aria-hidden="true">
      <h2>STAMPEDE</h2>
      <span
        v-for="(runner, i) in field"
        :key="i"
        class="runner"
        :style="{
          animationDelay: `${runner.delay}s`,
          animationDuration: `${runner.duration}s`,
          height: `${runner.scale * 62}vh`,
          bottom: `${-runner.drop}vh`,
          zIndex: Math.round(runner.scale * 100),
        }"
      >
        <span class="stride"><FigureArt :unit="runner.unit" /></span>
      </span>
    </div>
  </Teleport>
</template>

<style scoped>
.stampede {
  position: fixed;
  inset: 0;
  z-index: 95;
  overflow: hidden;
  pointer-events: none;
  animation: rumble 0.11s linear infinite alternate;
}

@keyframes rumble {
  to {
    transform: translateY(5px);
  }
}

h2 {
  position: absolute;
  inset: 12% 0 auto;
  font-size: 15vw;
  font-weight: 900;
  text-align: center;
  color: var(--yellow);
  opacity: 0;
  animation: shout 2.8s 0.3s both;
}

@keyframes shout {
  0%,
  100% {
    opacity: 0;
    transform: scale(1.25) skewX(-12deg);
  }
  15%,
  80% {
    opacity: 1;
    transform: skewX(-12deg);
  }
}

.runner {
  position: absolute;
  left: 0;
  animation: run linear both;
}

@keyframes run {
  from {
    transform: translateX(-45vw);
  }
  to {
    transform: translateX(120vw);
  }
}

.stride {
  display: block;
  height: 100%;
  transform-origin: 50% 100%;
  animation: gallop 0.23s ease-in-out infinite alternate;
}

@keyframes gallop {
  from {
    transform: rotate(9deg);
  }
  to {
    transform: rotate(17deg) translateY(-7%);
  }
}

@media (prefers-reduced-motion: reduce) {
  h2 {
    opacity: 1;
    animation: none;
  }
  .runner {
    display: none;
  }
}
</style>
