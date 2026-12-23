<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ name: string | null }>()

/** Hand-drawn line glyphs on a 48-unit grid, one per class, in the same hand as the dome. */
const GLYPHS: Record<string, string> = {
  Barbarian: 'M24 5v38M24 11C18 6 12 7 9 12c4 3 5 9 1 13 5 3 10 1 14-3M24 11c6-5 12-4 15 1-4 3-5 9-1 13-5 3-10 1-14-3',
  Bard: 'M14 8c-3 11 0 19 10 22 10-3 13-11 10-22M14 8h-5M34 8h5M16 15h16M20 15v11M24 15v15M28 15v11M24 30v11M16 41h16',
  Cleric: 'M24 12v24M16 20h16M24 4v3M24 41v3M4 24h3M41 24h3M10 10l2 2M36 36l2 2M38 10l-2 2M12 36l-2 2M24 7a17 17 0 1 0 0 34 17 17 0 0 0 0-34z',
  Druid: 'M24 44V20M24 32C12 32 8 23 9 13c10 0 15 6 15 19zM24 26c0-11 5-17 15-19 2 11-3 18-15 19M15 19l9 13M34 12L24 26',
  Fighter: 'M8 6l25 25M40 6L15 31M28 36l10-10M10 26l10 10M34 32l8 9M14 32l-8 9M8 6v6M8 6h6M40 6v6M40 6h-6',
  Monk: 'M24 6a18 18 0 1 0 0 36 18 18 0 0 0 0-36zM24 6a9 9 0 0 1 0 18 9 9 0 0 0 0 18M24 13v4M22 15h4M24 31v4M22 33h4',
  Paladin: 'M24 4l16 6v12c0 11-6 18-16 22C14 40 8 33 8 22V10zM24 13l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  Ranger: 'M11 7c19 2 28 11 30 30M11 7l30 30M7 41l25-25M23 15h10v10M7 41l1-8M7 41l8-1',
  Rogue: 'M24 4l5 9-2 17h-6l-2-17zM24 9v18M13 30h22M13 30l-2 4M35 30l2 4M24 30v11M20 41h8',
  Sorcerer: 'M25 4c1 9 13 13 13 25a14 14 0 0 1-28 0c0-7 4-10 5-16 4 3 5 6 5 10 5-5 6-11 5-19zM24 43c-5 0-7-3-7-7 0-5 5-6 6-11 5 4 8 7 8 12 0 4-3 6-7 6z',
  Warlock: 'M4 21c6-8 12-12 20-12s14 4 20 12c-6 8-12 12-20 12S10 29 4 21zM24 14v14M20 21c0-5 2-7 4-7s4 2 4 7-2 7-4 7-4-2-4-7zM13 32l-3 9M24 35v9M35 32l3 9',
  Wizard: 'M5 40h38M11 40L25 6l6 9-4 4 9 21M16 32h17M39 7v8M35 11h8M10 10v6M7 13h6',
}
/** Custom classes from a hand-edited save still get a die to stand on. */
const FALLBACK = 'M24 4l17 10v20L24 44 7 34V14zM24 4L12 30h24zM12 30L7 14M36 30l5-16M12 30l12 14 12-14'

const path = computed(() => (props.name && GLYPHS[props.name]) || FALLBACK)
</script>

<template>
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <path :d="path" />
  </svg>
</template>
