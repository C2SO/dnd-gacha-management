<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { hush, sfx } from '../audio/sfx'
import OverlayShell from '../components/OverlayShell.vue'
import Portrait from '../components/Portrait.vue'
import { useSession } from '../composables/useSession'
import { reducedMotion } from '../utils/motion'
import { splitName } from '../utils/unitPresentation'

/**
 * Every asset on every banner has been summoned, so they are introduced the way a certain fighting
 * game would: one at a time, then much too fast, then all at once.
 */
const emit = defineEmits<{ close: [] }>()
const session = useSession()

const cast = session.drawnUnits.value.slice()
const names = cast.map((u) => splitName(u.name).base)
const fallen = computed(() => new Set(session.state.draws.filter((d) => d.lost).map((d) => d.unitId)))

/* ---------- the roll call ---------- */

/** When each name lands. The first few can be read; nobody is meant to catch the last sixty. */
const cues: number[] = []
let gap = 380
for (let i = 0, at = 150; i < cast.length; i++) {
  cues.push(at)
  at += gap
  if (i >= 3) gap = Math.max(16, gap * 0.85)
}
const ROLL_MS = (cues.at(-1) ?? 0) + 200
/** Names that stay up long enough to be worth a full portrait. All mounted early, so none pop in late. */
const spots = cast.slice(0, cues.filter((at, i) => i === 0 || at - cues[i - 1] > 90).length)

const called = ref(0)
const here = ref(false)
let frame = 0

function finale() {
  if (here.value) return
  cancelAnimationFrame(frame)
  hush('music', 0.05)
  called.value = cast.length
  here.value = true
  sfx.everyone()
}

/** The first click gets to the point. The second one leaves. */
function press() {
  if (here.value) emit('close')
  else finale()
}

onMounted(() => {
  if (reducedMotion()) return finale()
  sfx.rollCall(cues.map((ms) => ms / 1000))
  const start = performance.now()
  const step = () => {
    const elapsed = performance.now() - start
    while (called.value < cues.length && cues[called.value] <= elapsed) called.value++
    if (elapsed >= ROLL_MS) finale()
    else frame = requestAnimationFrame(step)
  }
  step()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  hush('music', 0.5)
})

/* ---------- the wall ---------- */

/** Where everyone stands. Scattered, so the wall fills up all over instead of row by row. */
const places = cast.map((_, i) => i)
for (let i = places.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1))
  ;[places[i], places[j]] = [places[j], places[i]]
}

/** Long names shrink rather than run off the screen. */
const sizeOf = (name: string) => `min(11rem, ${Math.min(13, 118 / name.length).toFixed(1)}vw)`

/** The column count that fills the screen with the fewest holes and the least squashed faces. */
const shape = ref({ cols: 15, rows: 6 })
function fit() {
  const best = { score: Infinity, cols: 1, rows: 1 }
  for (let cols = 3; cols <= 24; cols++) {
    const rows = Math.ceil(cast.length / cols)
    const ratio = innerWidth / cols / (innerHeight / rows)
    const score = Math.abs(Math.log(ratio / 0.8)) + (cols * rows - cast.length) * 0.12
    if (score < best.score) Object.assign(best, { score, cols, rows })
  }
  shape.value = { cols: best.cols, rows: best.rows }
}
fit()
onMounted(() => addEventListener('resize', fit))
onBeforeUnmount(() => removeEventListener('resize', fit))

const aside = computed(() => {
  const dead = fallen.value.size
  if (dead) return `All ${cast.length} of them, including ${dead === 1 ? 'the one who is' : `the ${dead} who are`} technically dead.`
  return `All ${cast.length} of them. Catering was told twelve.`
})
</script>

<template>
  <OverlayShell label="Everyone is here" :z="95" backdrop="solid" sticky @close="$emit('close')">
    <div class="house" :class="{ here }" @click="press">
      <div class="wall" :style="{ '--cols': shape.cols, '--rows': shape.rows }" aria-hidden="true">
        <span
          v-for="who in places"
          :key="cast[who].id"
          :class="{ in: who < called, dead: fallen.has(cast[who].id) }"
          :data-rarity="cast[who].rarity"
        >
          <Portrait :unit="cast[who]" :zoom="0.62" :level="44" eager />
        </span>
      </div>

      <template v-if="!here">
        <div class="stage" :class="{ rushed: called > spots.length }" aria-hidden="true">
          <span v-for="(unit, i) in spots" :key="unit.id" :class="{ up: i === called - 1 }" :data-rarity="unit.rarity">
            <Portrait :unit="unit" size="lg" :zoom="0.42" :level="36" eager />
          </span>
        </div>
        <p v-if="called" :key="called" class="name" :class="{ blur: called > spots.length }" :style="{ fontSize: sizeOf(names[called - 1]) }" aria-hidden="true">
          <b class="num">{{ called }}</b>{{ names[called - 1] }}
        </p>
      </template>

      <div v-if="here" class="title">
        <h2>Everyone<br />is here!</h2>
        <p>{{ aside }}</p>
        <button class="btn btn-primary" type="button" @click.stop="$emit('close')">Back to the show</button>
      </div>
      <div v-if="here" class="flash" aria-hidden="true"></div>
    </div>
  </OverlayShell>
</template>

<style scoped>
.house {
  position: relative;
  height: 100%;
  overflow: hidden;
  cursor: pointer;
}

/* Tilted, and big enough that the tilt never shows a corner. */
.wall {
  position: absolute;
  inset: -9%;
  display: grid;
  grid-template: repeat(var(--rows), minmax(0, 1fr)) / repeat(var(--cols), minmax(0, 1fr));
  gap: 3px;
  transform: rotate(-4deg);
}

.wall > span {
  min-width: 0;
  overflow: hidden;
  opacity: 0;
  background: linear-gradient(color-mix(in srgb, var(--rarity) 60%, var(--plate-solid)), var(--plate-solid));
}

.wall .in {
  opacity: 1;
  animation: slam 0.22s cubic-bezier(0.2, 0.9, 0.3, 1) both;
}

.wall .dead {
  filter: grayscale(1) brightness(0.75);
}

@keyframes slam {
  from {
    opacity: 0;
    transform: scale(2.4);
    filter: brightness(4);
  }
}

/* A slanted window, one contender for your attention at a time. */
.stage {
  position: absolute;
  inset: 0;
  background: rgba(2, 5, 14, 0.6);
  transition: opacity 0.4s;
}

.stage > span {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: min(46rem, 96vw);
  overflow: hidden;
  opacity: 0;
  background: linear-gradient(color-mix(in srgb, var(--rarity) 85%, var(--plate-solid)), var(--plate-solid));
  clip-path: polygon(16% 0, 100% 0, 84% 100%, 0 100%);
  transform: translateX(-50%);
}

.stage > .up {
  opacity: 1;
  animation: enter 0.2s var(--out) both;
}

@keyframes enter {
  from {
    transform: translateX(-20%);
    filter: brightness(2.5);
  }
}

.stage.rushed {
  opacity: 0;
}

.name {
  position: absolute;
  inset: auto 0 9%;
  display: grid;
  justify-items: center;
  font-family: var(--display);
  font-weight: 900;
  line-height: 0.92;
  text-align: center;
  text-transform: uppercase;
  text-shadow:
    0 0 1.2rem var(--void),
    0 0 4rem var(--void);
  white-space: nowrap;
  transform: skewX(-8deg);
  animation: punch 0.16s ease-out both;
}

.name b {
  font-size: clamp(1.4rem, 3.4vw, 3rem);
  color: var(--yellow);
}

/* Past reading speed. */
.name.blur {
  inset: 0;
  place-content: center;
  animation: none;
  opacity: 0.8;
}

@keyframes punch {
  from {
    transform: skewX(-8deg) scale(1.12);
  }
}

.title {
  position: absolute;
  inset: 0;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: var(--sp-4);
  text-align: center;
  background: radial-gradient(ellipse 62vw 48vh at 50% 50%, rgba(2, 5, 14, 0.88), rgba(2, 5, 14, 0.12));
}

h2 {
  font-size: clamp(3.4rem, 15vw, 14rem);
  font-weight: 900;
  line-height: 0.84;
  letter-spacing: -0.02em;
  text-transform: uppercase;
  color: var(--white);
  text-shadow:
    0 0.045em 0 var(--red),
    0 0 0.5em rgba(255, 43, 74, 0.55);
  transform: skewX(-8deg) rotate(-4deg);
  animation: land 0.4s cubic-bezier(0.3, 0, 0.4, 1) both;
}

@keyframes land {
  from {
    opacity: 0;
    transform: skewX(-8deg) rotate(-4deg) scale(3);
  }
  70% {
    opacity: 1;
    transform: skewX(-8deg) rotate(-4deg) scale(0.95);
  }
}

.title p {
  max-width: min(34rem, 90vw);
  margin-top: var(--sp-3);
  font-size: 1.35rem;
  font-weight: 600;
  text-wrap: balance;
}

.flash {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: var(--white);
  animation: gone 0.6s ease-out both;
}

@keyframes gone {
  to {
    opacity: 0;
  }
}
</style>
