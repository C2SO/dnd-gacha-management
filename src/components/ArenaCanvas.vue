<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { mountArena, unmountArena } from '../arena/useArena'

const canvas = ref<HTMLCanvasElement | null>(null)

onMounted(() => canvas.value && mountArena(canvas.value))
onBeforeUnmount(unmountArena)
</script>

<template>
  <canvas ref="canvas" class="arena" aria-hidden="true"></canvas>
</template>

<style scoped>
.arena {
  position: fixed;
  inset: 0;
  z-index: -1;
  width: 100%;
  height: 100%;
}

:global(.no-gl .arena) {
  display: none;
}
</style>
