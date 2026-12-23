<script setup lang="ts">
/**
 * The blueprint look: edge detection over the portrait, recolored as glowing line art. Done with
 * SVG filters instead of WebGL because Azur Lane's image host sends no CORS headers for this
 * site, so a shader could never read those textures. Filters work on any image that can load.
 */
const variants = [
  { id: 'bp-blue', line: '0.36 0.86 1', fill: '#0a3fb8', wash: 0.36 },
  { id: 'bp-gold', line: '1 0.76 0.3', fill: '#3a2000', wash: 0.6 },
]
const lineMatrix = (rgb: string) => {
  const [r, g, b] = rgb.split(' ')
  return `0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  3.6 0 0 0 -0.12`
}
</script>

<template>
  <svg width="0" height="0" class="defs" aria-hidden="true">
    <defs>
      <filter
        v-for="v in variants"
        :id="v.id"
        :key="v.id"
        color-interpolation-filters="sRGB"
        x="0"
        y="0"
        width="1"
        height="1"
      >
        <feColorMatrix
          in="SourceGraphic"
          values=".33 .5 .17 0 0  .33 .5 .17 0 0  .33 .5 .17 0 0  0 0 0 1 0"
          result="grey"
        />
        <feConvolveMatrix
          in="grey"
          order="3"
          kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1"
          divisor="1"
          preserveAlpha="true"
          result="edges"
        />
        <feColorMatrix in="edges" :values="lineMatrix(v.line)" result="tinted" />
        <feComposite in="tinted" in2="SourceAlpha" operator="in" result="lines" />
        <feFlood :flood-color="v.fill" :flood-opacity="v.wash" />
        <feComposite in2="SourceAlpha" operator="in" result="wash" />
        <feMerge>
          <feMergeNode in="wash" />
          <feMergeNode in="lines" />
        </feMerge>
      </filter>
    </defs>
  </svg>
</template>

<style scoped>
.defs {
  position: absolute;
}
</style>
