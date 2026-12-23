<script setup lang="ts">
defineProps<{ rarity: number }>()
</script>

<template>
  <span class="stars" :data-rarity="rarity">
    <i v-for="n in rarity" :key="n" aria-hidden="true"></i>
    <span class="sr-only">{{ rarity }} star</span>
  </span>
</template>

<style scoped>
.stars {
  display: inline-flex;
  gap: 0.22em;
}

i {
  width: 0.8em;
  height: 0.8em;
  background: var(--rarity);
  clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
}
</style>
