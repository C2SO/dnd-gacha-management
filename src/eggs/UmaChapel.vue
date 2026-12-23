<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { MOODS } from '../arena/moods'
import { setSceneMood } from '../arena/useArena'
import { hush, sfx } from '../audio/sfx'
import OverlayShell from '../components/OverlayShell.vue'
import Portrait from '../components/Portrait.vue'
import { useSession } from '../composables/useSession'
import type { Unit } from '../types'
import { splitName } from '../utils/unitPresentation'
import { BLESSINGS, isUma } from './lore'

defineEmits<{ close: [] }>()
const session = useSession()

const umas = computed(() => session.state.catalog.filter(isUma))
const lit = computed(() => umas.value.filter((u) => session.claimedBy.value.has(u.id)).length)
const verse = ref('O Three Goddesses, who art on the inside rail, hallowed be thy gallop.')

function pray(unit: Unit) {
  sfx.blessing()
  verse.value = `${BLESSINGS[Math.floor(Math.random() * BLESSINGS.length)]} Praise ${saint(unit)}.`
}

/** The faithful know there are eighteen. They do not know who until she has been called. */
function saint(unit: Unit): string {
  return session.disclosure(unit) === 'hidden' ? '???' : splitName(unit.name).base
}

onMounted(() => {
  setSceneMood(MOODS.chapel, 2)
  sfx.organ()
})
onBeforeUnmount(() => {
  setSceneMood(null)
  hush('chapel', 0.6)
})
</script>

<template>
  <OverlayShell label="The Chapel of the Final Furlong" :z="95" backdrop="clear" sticky @close="$emit('close')">
    <div class="chapel">
      <div class="rays" aria-hidden="true"></div>
      <header>
        <h2>Chapel of the Final Furlong</h2>
        <p aria-live="polite">{{ verse }}</p>
      </header>

      <ul>
        <li v-for="(uma, i) in umas" :key="uma.id" :class="{ lit: session.claimedBy.value.has(uma.id) }" :style="{ '--hue': (i * 47) % 360, '--i': i }">
          <button type="button" @click="pray(uma)">
            <span class="glass">
              <Portrait :unit="uma" :look="session.disclosure(uma) === 'full' ? 'color' : 'gold'" :zoom="0.46" :level="40" eager anonymous />
              <i class="lead" aria-hidden="true"></i>
            </span>
            <span class="candle" aria-hidden="true"><i></i></span>
            <span class="saint">St. {{ saint(uma) }}</span>
          </button>
        </li>
      </ul>

      <footer>
        <p>{{ lit ? `${lit} of ${umas.length} candles lit, one for each Uma called to the arena.` : 'No candles lit. No Uma has been called to the arena yet.' }}</p>
        <button class="btn" type="button" @click="$emit('close')">Go in peace</button>
      </footer>
    </div>
  </OverlayShell>
</template>

<style scoped>
.chapel {
  position: relative;
  display: grid;
  gap: clamp(0.6rem, 2.4vh, 1.5rem);
  align-content: center;
  min-height: 100%;
  padding: clamp(0.8rem, 2.4vh, 2rem) var(--gutter);
  text-align: center;
  background: radial-gradient(ellipse at 50% 0, rgba(120, 72, 8, 0.94), rgba(9, 3, 18, 0.98) 72%);
}

.rays {
  position: fixed;
  inset: -20% -20% 0;
  pointer-events: none;
  background: repeating-conic-gradient(from 160deg at 50% 0, rgba(255, 220, 140, 0.11) 0 3deg, transparent 3deg 8deg);
  mask-image: linear-gradient(#000, transparent 85%);
  animation: sway 14s ease-in-out infinite alternate;
}

@keyframes sway {
  to {
    transform: rotate(4deg);
  }
}

h2 {
  font-size: clamp(2rem, min(5.6vw, 8vh), 4.5rem);
  font-weight: 900;
  color: var(--gold-text);
  text-shadow: 0 0 40px var(--r5);
}

header p {
  max-width: 44rem;
  min-height: 1.8rem;
  margin: 0.5rem auto 0;
  font-size: 1.2rem;
  font-weight: 600;
  color: var(--gold-text);
  text-wrap: balance;
}

ul {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(5.6rem, 7.4rem));
  justify-content: center;
  gap: clamp(0.4rem, 1.4vh, 1.1rem) 1rem;
  max-width: 80rem;
  margin: 0 auto;
}

li {
  animation: rise 0.8s var(--out) calc(var(--i) * 55ms) both;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(40px);
  }
}

li button {
  display: grid;
  justify-items: center;
  width: 100%;
}

.glass {
  position: relative;
  width: 100%;
  height: clamp(7.5rem, 20vh, 11.5rem);
  overflow: hidden;
  border: 3px solid var(--void);
  outline: 2px solid var(--gold-line);
  border-radius: 50% 50% 0 0 / 34% 34% 0 0;
  background: conic-gradient(
    from 20deg at 50% 38%,
    hsl(var(--hue) 85% 42%),
    hsl(calc(var(--hue) + 60) 85% 38%) 20%,
    hsl(calc(var(--hue) + 150) 80% 34%) 45%,
    hsl(calc(var(--hue) + 220) 85% 44%) 70%,
    hsl(var(--hue) 85% 42%)
  );
  filter: brightness(0.5) saturate(0.7);
  transition: filter 0.6s;
}

.lit .glass,
li button:hover .glass {
  filter: none;
  box-shadow: 0 0 34px hsl(var(--hue) 90% 55% / 0.75);
}

.lead {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(63deg, transparent 48.6%, rgba(5, 2, 10, 0.75) 49% 50.4%, transparent 50.8%),
    linear-gradient(-58deg, transparent 38.6%, rgba(5, 2, 10, 0.75) 39% 40.4%, transparent 40.8%),
    linear-gradient(transparent 71%, rgba(5, 2, 10, 0.75) 71.4% 72.4%, transparent 72.8%);
}

.candle {
  position: relative;
  width: 0.7rem;
  height: 1rem;
  margin-top: 1rem;
  background: linear-gradient(var(--gold-text), #b99a63);
}

.candle i {
  position: absolute;
  left: 50%;
  bottom: 100%;
  width: 0.55rem;
  height: 0.95rem;
  border-radius: 50% 50% 50% 50% / 70% 70% 30% 30%;
  background: radial-gradient(circle at 50% 75%, var(--white), var(--r5) 60%, transparent);
  box-shadow: 0 0 20px 6px rgba(255, 171, 26, 0.6);
  opacity: 0;
  transform: translateX(-50%);
  transform-origin: 50% 100%;
}

.lit .candle i {
  opacity: 1;
  animation: flicker 0.9s ease-in-out infinite alternate;
}

@keyframes flicker {
  to {
    transform: translateX(-50%) scale(0.86, 1.14) skewX(4deg);
  }
}

.saint {
  margin-top: 0.4rem;
  font-size: 0.9rem;
  line-height: 1.15;
  color: var(--gold-text);
}

footer {
  display: grid;
  justify-items: center;
  gap: var(--sp-3);
  color: var(--gold-text);
}

footer .btn {
  --tone: var(--r5);
}
</style>
