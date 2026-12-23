<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Unit } from '../types'
import { isPainting, portraitUrl } from '../utils/portrait'
import { monogramFor } from '../utils/unitPresentation'

/**
 * A whole figure, uncropped, standing on the bottom of its box. `scan` splits at `--seam`:
 * blueprint to the left of it, full color to the right.
 */
const props = withDefaults(
  defineProps<{ unit: Unit; look?: 'color' | 'blueprint' | 'scan'; tint?: 'blue' | 'gold'; alt?: string; anonymous?: boolean }>(),
  { look: 'color', tint: 'blue', alt: '', anonymous: false },
)
const emit = defineEmits<{ size: [width: number, height: number] }>()

const original = ref(false)
const failed = ref(false)
const loaded = ref(false)

watch(
  () => props.unit.imageUrl,
  () => {
    original.value = failed.value = loaded.value = false
  },
)

const src = computed(() => {
  if (!props.unit.imageUrl || failed.value) return ''
  return original.value ? props.unit.imageUrl : portraitUrl(props.unit.imageUrl, 'figure')
})
const layers = computed(() => (props.look === 'scan' ? ['blueprint', 'color'] : [props.look]))

function onLoad(event: Event) {
  const image = event.target as HTMLImageElement
  loaded.value = true
  emit('size', image.naturalWidth, image.naturalHeight)
}

function onError() {
  if (original.value || src.value === props.unit.imageUrl) failed.value = true
  else original.value = true
}
</script>

<template>
  <span class="figure" :class="[look, tint, { loaded, painting: isPainting(unit) }]">
    <span v-if="failed || !unit.imageUrl" class="monogram" aria-hidden="true">{{ anonymous ? '?' : monogramFor(unit) }}</span>
    <template v-else>
      <img
        v-for="layer in layers"
        :key="layer"
        :class="`as-${layer}`"
        :src="src"
        :alt="layer === 'color' ? alt : ''"
        draggable="false"
        decoding="async"
        referrerpolicy="no-referrer"
        @load="onLoad"
        @error="onError"
      />
    </template>
  </span>
</template>

<style scoped>
.figure {
  position: relative;
  display: grid;
  /* A definite row, or the images' percentage heights fall back to their natural size. */
  grid-template-rows: 100%;
  justify-items: center;
  height: 100%;
}

img {
  grid-area: 1 / 1;
  display: block;
  max-width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center bottom;
  opacity: 0;
  transition: opacity 0.35s;
}

.loaded img {
  opacity: 1;
}

.as-blueprint {
  filter: url(#bp-blue);
}

.gold .as-blueprint {
  filter: url(#bp-gold);
}

.scan .as-blueprint {
  clip-path: inset(0 calc(100% - var(--seam)) 0 0);
}

.scan .as-color {
  clip-path: inset(0 0 0 var(--seam));
}

/* Paintings are rectangles. Feathering the edges makes them read as projections instead. */
.painting {
  mask-image: linear-gradient(transparent, #000 7% 80%, transparent), linear-gradient(90deg, transparent, #000 11% 89%, transparent);
  mask-composite: intersect;
}

.monogram {
  align-self: center;
  font-family: var(--display);
  font-size: 34vh;
  font-weight: 900;
  color: color-mix(in srgb, var(--cyan) 45%, transparent);
}

.gold .monogram {
  color: var(--r5);
}
</style>
