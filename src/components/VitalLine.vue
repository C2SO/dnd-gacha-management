<script setup lang="ts">
/** A heartbeat. Or, for the fallen, the absence of one. */
withDefaults(defineProps<{ fallen?: boolean; offset?: number }>(), { fallen: false, offset: 0 })
</script>

<template>
  <svg class="vital" :class="{ fallen }" viewBox="0 0 160 32" preserveAspectRatio="none" aria-hidden="true">
    <path v-if="fallen" d="M0 20H160" />
    <template v-else>
      <path class="trace" d="M0 20h40l5-6 5 6h8l4 5 6-23 6 28 5-10h14l6-5 6 5h55" />
      <path
        class="sweep"
        pathLength="100"
        :style="{ animationDelay: `${-offset * 0.37}s` }"
        d="M0 20h40l5-6 5 6h8l4 5 6-23 6 28 5-10h14l6-5 6 5h55"
      />
    </template>
  </svg>
</template>

<style scoped>
.vital {
  display: block;
  width: 100%;
  height: 2rem;
}

path {
  fill: none;
  stroke: var(--cyan);
  stroke-width: 1.8;
  vector-effect: non-scaling-stroke;
}

.trace {
  opacity: 0.3;
}

.sweep {
  stroke-dasharray: 22 100;
  animation: beat 1.7s linear infinite;
}

.fallen path {
  stroke: var(--red);
}

@keyframes beat {
  from {
    stroke-dashoffset: 22;
  }
  to {
    stroke-dashoffset: -100;
  }
}
</style>
