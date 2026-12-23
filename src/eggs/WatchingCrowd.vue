<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * Leave the show running with nobody at the controls and the seats start to lean in. They sit
 * back down by themselves: whoever left the screen up may still need to read it.
 */
defineProps<{ still: boolean }>()
const emit = defineEmits<{ leave: [] }>()
const STAY_MS = 24_000

const eyes = ref<{ x: number; y: number; size: number; delay: number; blink: number }[]>([])
let more: ReturnType<typeof setInterval> | undefined
let bored: ReturnType<typeof setTimeout> | undefined

function arrive(count: number) {
  for (let i = 0; i < count; i++) {
    eyes.value.push({
      x: 3 + Math.random() * 92,
      y: 5 + Math.random() * 86,
      size: 0.6 + Math.random() ** 2 * 2.4,
      delay: Math.random() * 3,
      blink: 3 + Math.random() * 6,
    })
  }
}

onMounted(() => {
  arrive(5)
  more = setInterval(() => arrive(3), 1400)
  bored = setTimeout(() => emit('leave'), STAY_MS)
})
onBeforeUnmount(() => {
  clearInterval(more)
  clearTimeout(bored)
})
</script>

<template>
  <Teleport to="body">
    <div class="dark" aria-hidden="true">
      <span
        v-for="(eye, i) in eyes"
        :key="i"
        class="pair"
        :style="{ left: `${eye.x}%`, top: `${eye.y}%`, fontSize: `${eye.size}rem`, animationDelay: still ? '0s' : `${eye.delay}s` }"
      >
        <i :style="{ animationDuration: `${eye.blink}s` }"></i><i :style="{ animationDuration: `${eye.blink}s` }"></i>
      </span>
      <p>Don’t stop on our account.</p>
    </div>
  </Teleport>
</template>

<style scoped>
.dark {
  position: fixed;
  inset: 0;
  z-index: 110;
  pointer-events: none;
  background: rgba(0, 0, 0, 0.82);
  animation: dusk 5s ease-in both;
}

@keyframes dusk {
  from {
    opacity: 0;
  }
}

.pair {
  position: absolute;
  display: flex;
  gap: 0.45em;
  opacity: 0;
  animation: open 1.6s ease-out forwards;
}

@keyframes open {
  to {
    opacity: 1;
  }
}

i {
  width: 0.62em;
  height: 0.3em;
  background: var(--red);
  border-radius: 100% 0 100% 0;
  box-shadow: 0 0 0.7em var(--red);
  animation: blink 5s infinite;
}

i:last-child {
  border-radius: 0 100% 0 100%;
}

@keyframes blink {
  0%,
  93%,
  100% {
    transform: none;
  }
  96% {
    transform: scaleY(0.05);
  }
}

p {
  position: absolute;
  inset: auto 0 12%;
  font-size: 1.5rem;
  font-weight: 600;
  text-align: center;
  color: var(--red-soft);
  animation: open 3s 9s both;
}
</style>
