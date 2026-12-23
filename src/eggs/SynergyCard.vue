<script setup lang="ts">
import { onMounted } from 'vue'
import { sfx } from '../audio/sfx'
import OverlayShell from '../components/OverlayShell.vue'
import Portrait from '../components/Portrait.vue'
import { useSession } from '../composables/useSession'
import { splitName } from '../utils/unitPresentation'
import type { EggScene } from './useEggs'

defineProps<{ scene: Extract<EggScene, { id: 'synergy' }> }>()
defineEmits<{ close: [] }>()
const { claimedBy } = useSession()
onMounted(sfx.synergy)
</script>

<template>
  <OverlayShell :label="scene.synergy.title" :z="95" @close="$emit('close')">
    <div class="synergy" @click="$emit('close')">
      <div class="faces" :style="{ '--n': scene.units.length }">
        <span v-for="(unit, i) in scene.units" :key="unit.id" :style="{ '--i': i }" :data-rarity="unit.rarity">
          <Portrait :unit="unit" size="lg" :zoom="0.36" :level="42" eager />
          <small><b>{{ splitName(unit.name).base }}</b>fights for {{ claimedBy.get(unit.id)?.name || 'nobody' }}</small>
        </span>
      </div>
      <div class="caption">
        <h2>{{ scene.synergy.title }}</h2>
        <p>{{ scene.synergy.line }}</p>
        <button class="btn btn-primary" type="button">Carry on</button>
      </div>
    </div>
  </OverlayShell>
</template>

<style scoped>
.synergy {
  width: min(64rem, 100%);
}

.faces {
  display: grid;
  grid-template-columns: repeat(var(--n), 1fr);
  height: min(48vh, 26rem);
}

.faces span {
  position: relative;
  margin: 0 -1.4rem;
  overflow: hidden;
  background: linear-gradient(color-mix(in srgb, var(--rarity) 70%, var(--plate-solid)), var(--plate-solid));
  clip-path: polygon(13% 0, 100% 0, 87% 100%, 0 100%);
  animation: slam 0.55s var(--out) calc(var(--i) * 0.13s) both;
}

@keyframes slam {
  from {
    opacity: 0;
    transform: translateY(calc((var(--i) - 0.5) * 60vh));
  }
}

.faces small {
  position: absolute;
  inset: 0 0 auto;
  padding: 0.7rem 0.5rem 2.6rem;
  font-size: 1rem;
  font-weight: 600;
  text-align: center;
  background: linear-gradient(color-mix(in srgb, var(--void) 85%, transparent), transparent);
}

.faces small b {
  display: block;
  font-family: var(--display);
  font-size: clamp(1.1rem, 2.4vw, 1.7rem);
  font-weight: 800;
  line-height: 1.05;
}

.caption {
  position: relative;
  margin-top: -2.6rem;
  text-align: center;
}

h2 {
  display: inline-block;
  padding: 0.3rem 1.6rem 0.4rem;
  font-size: clamp(2rem, 6vw, 4.6rem);
  font-weight: 900;
  color: var(--void);
  background: var(--yellow);
  transform: rotate(-2deg);
  animation: stamp 0.35s 0.42s cubic-bezier(0.3, 0, 0.5, 1) both;
}

@keyframes stamp {
  from {
    opacity: 0;
    transform: rotate(-9deg) scale(1.9);
  }
}

p {
  max-width: 40rem;
  margin: var(--sp-4) auto;
  font-size: 1.25rem;
  font-weight: 600;
  text-wrap: balance;
}
</style>
