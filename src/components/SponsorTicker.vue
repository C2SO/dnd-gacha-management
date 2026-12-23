<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { isLateNight, LATE_NIGHT_SLOGANS, SPONSOR_SLOGANS } from '../data/defaults'

/** Rotating sponsor spot. Pure flavor: the Thunderdome is paid for somehow. */
const HOLD_MS = 9000
const slots = () => (isLateNight() ? LATE_NIGHT_SLOGANS : SPONSOR_SLOGANS)
const index = ref(Math.floor(Math.random() * SPONSOR_SLOGANS.length))
const line = ref(slots()[index.value % slots().length])
let timer: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  timer = setInterval(() => {
    index.value++
    line.value = slots()[index.value % slots().length]
  }, HOLD_MS)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <div class="ticker" role="complementary" aria-label="Sponsor message">
    <b>Sponsored</b>
    <Transition name="swap" mode="out-in"><span :key="line">{{ line }}</span></Transition>
  </div>
</template>

<style scoped>
.ticker {
  display: flex;
  align-items: baseline;
  gap: 0.75rem;
  color: var(--text-dim);
}

b {
  flex: none;
  padding: 0.05rem 0.5rem;
  font-weight: 700;
  color: var(--void);
  background: var(--cyan);
}

.swap-enter-active,
.swap-leave-active {
  transition:
    opacity 0.25s,
    transform 0.25s;
}

.swap-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.swap-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
