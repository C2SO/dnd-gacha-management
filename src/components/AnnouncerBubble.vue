<script setup lang="ts">
import { onMounted } from 'vue'
import { useAnnouncer } from '../composables/useAnnouncer'

const { speech, interrupt, schedule } = useAnnouncer()
onMounted(schedule)
</script>

<template>
  <div class="booth" aria-live="polite">
    <Transition name="air">
      <button v-if="speech" type="button" class="bubble" @click="interrupt">
        <span class="who">
          <i v-for="n in 11" :key="n" :style="{ animationDelay: `${n * -0.17}s`, height: `${4 + ((n * 7) % 11)}px` }" aria-hidden="true"></i>
          Announcer
        </span>
        <span :key="speech.key" class="line">{{ speech.text }}</span>
      </button>
    </Transition>
  </div>
</template>

<style scoped>
.booth {
  position: fixed;
  left: var(--gutter);
  bottom: var(--booth, var(--gutter));
  z-index: 75;
  width: min(27rem, calc(100vw - 2 * var(--gutter)));
  pointer-events: none;
}

.bubble {
  display: block;
  width: 100%;
  padding: 0.8rem 1.2rem 0.9rem;
  color: var(--text);
  background: var(--red-plate);
  border: 1px solid var(--red);
  clip-path: polygon(0 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%);
  pointer-events: auto;
}

.who {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 1.1rem;
  font-size: 0.9rem;
  color: var(--red-soft);
}

.who i {
  width: 3px;
  background: var(--red);
  animation: talk 0.42s ease-in-out infinite alternate;
}

.who i:last-of-type {
  margin-right: 0.5rem;
}

@keyframes talk {
  to {
    transform: scaleY(0.25);
  }
}

.line {
  display: block;
  margin-top: 0.3rem;
  font-size: 1.12rem;
  font-weight: 600;
  line-height: 1.3;
  text-wrap: pretty;
}

.air-enter-active,
.air-leave-active {
  transition:
    transform 0.35s var(--out),
    opacity 0.25s;
}

.air-enter-from,
.air-leave-to {
  opacity: 0;
  transform: translateX(-24px);
}
</style>
