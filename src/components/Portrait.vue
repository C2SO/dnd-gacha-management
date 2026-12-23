<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Unit } from '../types'
import { monogramFor } from '../utils/unitPresentation'
import { focusFor, isPainting, portraitUrl, widestCrop, type PortraitSize } from '../utils/portrait'

/**
 * One asset's art, cropped so the face lands in the same place whatever the source looks like.
 * `blueprint` and `gold` draw it as an unresolved scan; `scan` starts as one and sweeps to color.
 */
const props = withDefaults(
  defineProps<{
    unit: Unit
    size?: PortraitSize
    look?: 'color' | 'blueprint' | 'gold' | 'scan'
    /** Head width as a share of the frame width. Bigger is closer. */
    zoom?: number
    /** Where the face sits vertically, in percent of the frame. */
    level?: number
    /** How far below `level` the face may drop, in percent, to close a gap under the art. */
    slack?: number
    alt?: string
    eager?: boolean
    /** Missing art shows a question mark instead of an initial. */
    anonymous?: boolean
  }>(),
  { size: 'sm', look: 'color', zoom: 0.4, level: 34, slack: 14, alt: '', eager: false, anonymous: false },
)

type Source = 'thumb' | 'original' | 'none'
const source = ref<Source>('thumb')
const loaded = ref(false)

watch(
  () => props.unit.imageUrl,
  () => {
    source.value = 'thumb'
    loaded.value = false
  },
)

const src = computed(() => {
  if (!props.unit.imageUrl || source.value === 'none') return ''
  return source.value === 'thumb' ? portraitUrl(props.unit.imageUrl, props.size) : props.unit.imageUrl
})

/** A thumbnail can be missing while the original is fine, so the original gets a turn first. */
function onError() {
  const original = source.value === 'thumb' && src.value !== props.unit.imageUrl
  source.value = original ? 'original' : 'none'
}

const placement = computed(() => {
  const focus = focusFor(props.unit)
  if (!focus) return { class: 'plain', style: {} }
  const [x, y, head, cut] = focus
  let width = (props.zoom / (head / 100)) * 100
  if (isPainting(props.unit)) {
    // Paintings have hard edges, so no edge may ever show. Aim for the face, but stop sliding
    // wherever that would pull the picture away from a side of the frame.
    width = Math.max(width, 5000 / Math.min(x, 100 - x))
    return {
      class: 'covering',
      style: {
        width: `${width}%`,
        transform: `translate(clamp(100cqw - 100%, 50cqw - ${x}%, 0px), clamp(100cqh - 100%, ${props.level}cqh - ${y}%, 0px))`,
      },
    }
  }
  // Bodies usually hang below the face. When one does not, aiming for the face alone leaves the art
  // dangling from the top of the frame, so let it slide down: until it meets the bottom if it is
  // taller than the frame, or halfway if it is shorter.
  const across = cut === 'right' ? '100cqw - 100%' : `50cqw - ${x}%`
  const down = `${props.level}cqh - ${y}%`
  const spare = '100cqh - 100%'
  return {
    class: 'aimed',
    style: {
      width: `min(${width}%, ${widestCrop(props.unit.imageUrl, props.size)})`,
      transform: `translate(calc(${across}), max(${down}, min(${spare}, (${spare}) / 2, ${down} + ${props.slack}cqh)))`,
    },
  }
})

const layers = computed(() => (props.look === 'scan' ? ['blueprint', 'color'] : [props.look]))
</script>

<template>
  <span class="portrait" :class="[look, { loaded }]">
    <!-- Only for art that does not exist. While it is merely on its way, the frame stays empty. -->
    <span v-if="!src" class="monogram" aria-hidden="true">{{ anonymous ? '?' : monogramFor(unit) }}</span>
    <template v-else>
      <span v-for="(layer, i) in layers" :key="layer" class="layer" :class="`as-${layer}`">
        <img
          :src="src"
          :alt="i === layers.length - 1 ? alt : ''"
          :class="placement.class"
          :style="placement.style"
          :loading="eager ? 'eager' : 'lazy'"
          decoding="async"
          draggable="false"
          referrerpolicy="no-referrer"
          @load="loaded = true"
          @error="onError"
        />
      </span>
    </template>
  </span>
</template>

<style scoped>
.portrait {
  position: relative;
  /* Lets the art measure itself against the frame it hangs in. */
  container-type: size;
  display: block;
  overflow: hidden;
  width: 100%;
  height: 100%;
}

.monogram {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-family: var(--display);
  font-weight: 900;
  font-size: clamp(2rem, 40cqi, 6rem);
  color: color-mix(in srgb, var(--rarity, var(--blue)) 60%, transparent);
}

.layer {
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity 0.3s;
}

.loaded .layer {
  opacity: 1;
}

img {
  display: block;
  max-width: none;
}

.aimed {
  position: absolute;
  top: 0;
  left: 0;
  height: auto;
}

.covering {
  position: absolute;
  top: 0;
  left: 0;
  min-height: 100%;
  object-fit: cover;
}

.plain {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
}

.as-blueprint img {
  filter: url(#bp-blue);
}

.as-gold img {
  filter: url(#bp-gold);
}

.scan.loaded .as-color {
  animation: resolve 0.75s var(--out) 0.1s both;
}

@keyframes resolve {
  from {
    clip-path: inset(0 100% 0 0);
  }
  to {
    clip-path: inset(0 0 0 0);
  }
}
</style>
