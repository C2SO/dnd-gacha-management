<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import type { Banner, Player } from '../types'
import type { DrawResult } from '../utils/drawEngine'
import { chargeMood, MOODS, rarityRgb, revealMood } from '../arena/moods'
import { burst, setSceneMood } from '../arena/useArena'
import { hush, sfx } from '../audio/sfx'
import { isHaruUrara } from '../eggs/lore'
import { useEggs } from '../eggs/useEggs'
import { reducedMotion, wait } from '../utils/motion'
import { preloadPortrait } from '../utils/portrait'
import { planBuildUp } from '../utils/suspense'
import AssetCard from './AssetCard.vue'
import AssetSheet from './AssetSheet.vue'
import FiveStarSplash from './FiveStarSplash.vue'
import OverlayShell from './OverlayShell.vue'
import UnitDetailModal from './UnitDetailModal.vue'

/**
 * Plays back a summon that has already happened. Every die was rolled and recorded before this
 * mounted, so nothing here can change a result; it only decides how long you have to wait.
 */
const props = defineProps<{
  results: DrawResult[]
  player: Player
  banner: Banner
  canRepeat: boolean
  /** How many draws another go would make. */
  repeat: number
}>()
const emit = defineEmits<{ close: []; again: []; revealed: [celebrated: ReadonlySet<number>] }>()

const eggs = useEggs()
const phase = ref<'charge' | 'cards' | 'results'>('charge')
const flipped = reactive(new Set<number>())
const splash = ref<number | null>(null)
const crashed = ref(false)
const shaking = ref(false)
const flash = ref<{ key: number; rarity: number } | null>(null)
const detailed = ref(false)
const expanded = ref<DrawResult | null>(null)
const cardRow = ref<HTMLElement | null>(null)
const dealt = ref(false)

const touch = matchMedia('(pointer: coarse)').matches
const best = Math.max(...props.results.map((r) => r.unit.rarity))
const tally = computed(() => {
  const counts: Record<number, number> = { 3: 0, 4: 0, 5: 0 }
  for (const r of props.results) counts[r.unit.rarity]++
  return counts
})

/* ---------- build-up ---------- */

const CLIMB_MS = reducedMotion() ? 500 : 3200
const plan = reducedMotion() ? { purpleAt: best > 3 ? 0.6 : null, blackout: best > 4 ? 250 : 0 } : planBuildUp(best)
/** The color on show, which knows no more than the audience does. */
const glow = ref(3)
const dark = ref(false)
const faces = ref(props.results.map(() => 1))
const locked = ref(0)

let alive = true
let skipped = false
let frame = 0

function breakInto(rarity: number) {
  glow.value = rarity
  flash.value = { key: Date.now(), rarity }
  shake()
  sfx.upgrade(rarity)
}

function climb(): Promise<void> {
  const start = performance.now()
  const lockAt = props.results.map((_, i) => CLIMB_MS * (0.25 + (0.55 * (i + 1)) / props.results.length))
  let lastSpin = 0
  let spins = 0
  sfx.charge(CLIMB_MS / 1000)

  return new Promise((resolve) => {
    const step = () => {
      if (!alive || skipped) return resolve()
      const elapsed = performance.now() - start
      const progress = Math.min(1, elapsed / CLIMB_MS)

      while (locked.value < lockAt.length && elapsed >= lockAt[locked.value]) {
        faces.value[locked.value] = props.results[locked.value].roll
        sfx.lock(locked.value)
        locked.value++
      }
      if (elapsed - lastSpin > 52) {
        lastSpin = elapsed
        for (let i = locked.value; i < faces.value.length; i++) {
          faces.value[i] = 1 + Math.floor(Math.random() * props.results[i].poolSize)
        }
        if (locked.value < faces.value.length && spins++ % 3 === 0) sfx.tick(progress * 20)
      }
      if (plan.purpleAt !== null && progress >= plan.purpleAt && glow.value < 4) breakInto(4)
      setSceneMood(chargeMood(glow.value, progress), 5)

      if (progress < 1) frame = requestAnimationFrame(step)
      else resolve()
    }
    step()
  })
}

async function buildUp() {
  await climb()
  if (!alive || skipped || !plan.blackout) return
  dark.value = true
  sfx.hold()
  setSceneMood(MOODS.blackout, 16)
  await wait(plan.blackout)
  if (!alive || skipped) return
  dark.value = false
  if (glow.value >= best) return
  breakInto(best)
  setSceneMood(chargeMood(best, 1), 16)
  await wait(reducedMotion() ? 200 : 800)
}

function shake() {
  shaking.value = false
  void nextTick(() => (shaking.value = true))
  setTimeout(() => (shaking.value = false), 450)
}

/* ---------- cards ---------- */

let resolveSplash: (() => void) | null = null
/** Cards that have been asked to turn and are thinking about it, with how hot each one is. */
const heat = reactive(new Map<number, number>())
/** Only one card at a time may hold the room's breath. */
let tense = false
let revealingAll = false
/** Assets whose personal celebration already ran, so the wrap-up does not repeat it. */
const celebrated = new Set<number>()

/**
 * A natural 1 needs a d20 or better. On the small dice at the end of a banner a 1 comes up every
 * few draws, and a disaster that happens every few draws is a delay.
 */
const NATURAL_DIE = 20

async function flip(index: number): Promise<void> {
  if (flipped.has(index) || heat.has(index) || tense || splash.value !== null || crashed.value || eggs.scene.value) return
  const { unit, roll, poolSize } = props.results[index]

  // Every card starts out the same. The good ones keep going.
  heat.set(index, 3)
  sfx.tease(3)
  await wait(reducedMotion() ? 0 : 280)
  // Something bigger may have started on another card meanwhile, and it gets to finish.
  while (alive && !skipped && (tense || splash.value !== null || crashed.value || eggs.scene.value)) await wait(80)
  if (!alive || skipped) return

  if (roll === 1 && poolSize >= NATURAL_DIE) {
    crashed.value = true
    sfx.crash()
    await wait(reducedMotion() ? 500 : 1150)
    crashed.value = false
    if (!alive || skipped) return
  }

  if (unit.rarity > 3) {
    tense = true
    for (let step = 4; step <= unit.rarity; step++) {
      heat.set(index, step)
      sfx.tease(step)
      setSceneMood({ ...revealMood(step), dim: 0.45 }, 5)
      await wait(reducedMotion() ? 120 : step === 5 ? 1100 : 800)
      if (!alive || skipped) return
    }
    hush('build', 0.05)
  }

  heat.delete(index)
  flipped.add(index)
  sfx.flip(unit.rarity)
  setSceneMood(revealMood(unit.rarity), 9)
  const box = cardRow.value?.children[index]?.getBoundingClientRect()
  if (box) {
    burst(box.x + box.width / 2, box.y + box.height / 2, rarityRgb(unit.rarity), { 3: 26, 4: 80, 5: 150 }[unit.rarity] ?? 26, unit.rarity / 5)
  }

  if (unit.rarity === 5) {
    shake()
    await wait(reducedMotion() ? 150 : 620)
    if (!alive || skipped) return
    splash.value = index
    await new Promise<void>((resolve) => (resolveSplash = resolve))
    splash.value = null
    tense = false
    setSceneMood(revealMood(3), 4)
  } else if (isHaruUrara(unit)) {
    await wait(700)
    if (!alive || skipped) return
    celebrated.add(unit.id)
    eggs.play({ id: 'first-place', unit })
    await eggs.quiet()
  }
  tense = false
  if (flipped.size === props.results.length) void finish()
}

const nextIndex = () => props.results.findIndex((_, i) => !flipped.has(i))

/** After a splash, keep the show moving: the button promised the next one. */
async function advance() {
  resolveSplash?.()
  if (revealingAll) return
  await nextTick()
  const next = nextIndex()
  if (next >= 0 && !skipped) void flip(next)
}

async function revealAll() {
  if (revealingAll) return
  revealingAll = true
  for (let i = nextIndex(); i >= 0 && alive && !skipped; i = nextIndex()) {
    await flip(i)
    await wait(reducedMotion() ? 0 : 260)
  }
}

async function finish(delay = 750) {
  await wait(reducedMotion() ? 0 : delay)
  if (!alive || phase.value === 'results') return
  phase.value = 'results'
  emit('revealed', celebrated)
}

/** Straight to the answers. Works at any point and always lands on the same results. */
function skip() {
  if (phase.value === 'results') return
  skipped = true
  crashed.value = false
  dark.value = false
  glow.value = best
  hush('build')
  resolveSplash?.()
  splash.value = null
  dealt.value = true
  props.results.forEach((_, i) => flipped.add(i))
  setSceneMood(revealMood(best), 8)
  sfx.flip(best)
  void finish(250)
}

function dismiss() {
  if (phase.value === 'results') close()
  else skip()
}

function close() {
  sfx.close()
  emit('close')
}

function onKey(event: KeyboardEvent) {
  if (event.key !== ' ' && event.key !== 'Enter') return
  if (event.target instanceof HTMLButtonElement || phase.value !== 'cards' || expanded.value) return
  event.preventDefault()
  if (nextIndex() >= 0) void flip(nextIndex())
}

onMounted(async () => {
  addEventListener('keydown', onKey)
  document.body.classList.add('showtime')
  const art = Promise.all(
    props.results.flatMap((r) => [
      preloadPortrait(r.unit, 'sm'),
      ...(r.unit.rarity === 5 ? [preloadPortrait(r.unit, 'lg')] : []),
    ]),
  )
  await buildUp()
  if (!alive || skipped) return
  // Hold the beam a moment longer if the art is still on its way, but never for long.
  await Promise.race([art, wait(2200)])
  if (!alive || skipped) return

  flash.value = { key: Date.now(), rarity: glow.value }
  shake()
  sfx.impact()
  setSceneMood(revealMood(3), 6)
  phase.value = 'cards'
  await nextTick()
  props.results.forEach((_, i) => sfx.deal(i))
  requestAnimationFrame(() => (dealt.value = true))
})

onBeforeUnmount(() => {
  alive = false
  cancelAnimationFrame(frame)
  hush('build')
  resolveSplash?.()
  removeEventListener('keydown', onKey)
  document.body.classList.remove('showtime')
  setSceneMood(null)
})
</script>

<template>
  <OverlayShell :label="`Summon for ${player.name}`" :z="70" backdrop="clear" sticky @close="dismiss">
    <div class="show" :class="[`is-${phase}`, { shaking, splashing: splash !== null, 'lights-out': dark }]" :data-rarity="glow">
      <!-- Build-up -->
      <div v-if="phase === 'charge'" class="charge">
        <p class="who" v-fit>{{ player.name }}</p>
        <div class="dice">
          <div v-for="(r, i) in results" :key="i" class="die" :class="{ locked: i < locked }">
            <b class="num">{{ faces[i] }}</b>
            <span>of {{ r.poolSize }}</span>
          </div>
        </div>
        <p class="on">{{ banner.name }}</p>
      </div>

      <!-- Cards, then the same cards as results -->
      <template v-else>
        <header class="bar">
          <template v-if="phase === 'cards'">
            <h2>Flip your cards</h2>
            <p>{{ touch ? 'Tap a card to turn it over.' : 'Click a card, or press space.' }}</p>
          </template>
          <template v-else>
            <h2 v-fit>{{ player.name }} drew</h2>
            <p class="tally">
              <span v-for="r in [5, 4, 3]" v-show="tally[r]" :key="r" :data-rarity="r"><b class="num">{{ tally[r] }}</b> {{ r }}★</span>
            </p>
          </template>
        </header>

        <div v-if="detailed" class="sheets">
          <AssetSheet v-for="r in results" :key="r.unit.id" :unit="r.unit" :roll="r.roll" :pool-size="r.poolSize" />
        </div>
        <div v-else ref="cardRow" class="cards" :class="[`n${results.length}`, { dealt }]">
          <div v-for="(r, i) in results" :key="r.unit.id" class="slot" :class="{ up: flipped.has(i) }" :style="{ '--i': i }">
            <div class="turn">
              <button v-if="!flipped.has(i)" class="back" :class="{ heating: heat.has(i) }" :data-rarity="heat.get(i)" type="button" :aria-label="`Flip card ${i + 1}, rolled ${r.roll} of ${r.poolSize}`" @click="flip(i)">
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <path d="M50 6 88 28v44L50 94 12 72V28zM50 6 26 66h48zM26 66 12 28M74 66l14-38M26 66l24 28 24-28M12 72l14-6M88 72l-14-6" />
                </svg>
                <span class="face num">{{ r.roll }}</span>
                <span class="brand">EVEN//ODDS</span>
              </button>
              <div v-else class="front">
                <AssetCard :unit="r.unit" :roll="r.roll" :pool-size="r.poolSize" look="scan" stats eager @open="expanded = r" />
              </div>
            </div>
          </div>
        </div>

        <footer class="bar foot">
          <template v-if="phase === 'cards'">
            <button class="btn" type="button" @click="skip">Skip to results</button>
            <button class="btn btn-primary" type="button" @click="revealAll">Reveal all</button>
          </template>
          <template v-else>
            <button class="btn" type="button" :aria-pressed="detailed" @click="detailed = !detailed">
              {{ detailed ? 'Show cards' : 'Full stat blocks' }}
            </button>
            <button class="btn" type="button" :disabled="!canRepeat" @click="emit('again')">Summon ×{{ repeat }} again</button>
            <button class="btn btn-primary" type="button" @click="close">Done</button>
          </template>
        </footer>
      </template>

      <button v-if="phase === 'charge'" class="btn skip" type="button" @click="skip">Skip</button>

      <FiveStarSplash
        v-if="splash !== null"
        :key="splash"
        :result="results[splash]"
        :contender="player.name"
        :next-label="nextIndex() < 0 ? 'See results' : `Next, ${flipped.size + 1} of ${results.length}`"
        @next="advance"
        @skip="skip"
      />

      <div v-if="flash" :key="flash.key" class="flash" :data-rarity="flash.rarity" aria-hidden="true"></div>

      <div v-if="crashed" class="crash" role="alert">
        <p class="num">NATURAL 1</p>
        <span>The broadcast has rolled a critical failure. Please stand by.</span>
      </div>
    </div>

    <UnitDetailModal v-if="expanded" :unit="expanded.unit" :roll="expanded.roll" :pool-size="expanded.poolSize" :claimed-by="player.name" @close="expanded = null" />
  </OverlayShell>
</template>

<style scoped>
.show {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-height: 100%;
}

.charge {
  position: fixed;
  inset: 0;
  display: grid;
  grid-template-rows: 1fr auto auto 1fr;
  justify-items: center;
  align-items: center;
  text-align: center;
  padding: var(--gutter);
}

.charge > * {
  transition: opacity 0.12s;
}

.lights-out .charge > * {
  opacity: 0.09;
}

.who {
  grid-row: 2;
  width: min(92vw, 80rem);
  font-family: var(--display);
  font-size: clamp(2.8rem, 9vw, 8.5rem);
  font-weight: 900;
  line-height: 0.95;
  white-space: nowrap;
  text-shadow: 0 0 60px var(--rarity);
}

.on {
  grid-row: 4;
  font-size: 1.25rem;
  font-weight: 600;
  align-self: start;
  margin-top: var(--sp-5);
}

.dice {
  grid-row: 3;
  display: flex;
  gap: clamp(0.4rem, 1.4vw, 1.2rem);
  margin-top: var(--sp-5);
}

.die {
  display: grid;
  align-content: center;
  width: clamp(3.9rem, 9vw, 8rem);
  aspect-ratio: 1;
  color: var(--text-dim);
  background: var(--plate);
  clip-path: polygon(50% 0, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%);
}

.die b {
  font-size: clamp(1.6rem, 4.2vw, 3.7rem);
  font-weight: 900;
  line-height: 0.95;
}

.die.locked {
  color: var(--void);
  background: var(--rarity);
  animation: lock 0.3s var(--out);
}

.die.locked span {
  font-weight: 600;
}

@keyframes lock {
  from {
    transform: scale(1.35);
  }
}

.skip {
  position: fixed;
  right: var(--gutter);
  bottom: var(--gutter);
}

/* ---------- cards ---------- */

.is-cards,
.is-results {
  grid-template-rows: auto 1fr auto;
  gap: var(--sp-4);
  padding: clamp(1rem, 3.2vh, 2.5rem) var(--gutter);
}

.bar {
  text-align: center;
}

.bar h2 {
  max-width: 100%;
  font-size: clamp(2rem, 5.6vh, 3.75rem);
  font-weight: 900;
  white-space: nowrap;
}

.bar p {
  margin-top: 0.4rem;
  color: var(--text-dim);
}

.tally {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0 var(--sp-4);
  font-size: 1.1rem;
}

.tally b {
  font-size: 1.5rem;
  color: var(--rarity);
}


.foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--sp-3);
}

.show > .cards {
  --card: min(17rem, calc((100vw - 2 * var(--gutter) - 4 * 1rem) / 5), calc((100vh - 15rem) * 0.625));
  display: flex;
  flex-wrap: wrap;
  align-content: center;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  perspective: 1600px;
}

.slot {
  width: var(--card);
  aspect-ratio: 5 / 8;
  opacity: 0;
  transform: translateY(70vh) rotate(calc((var(--i) - 2) * 9deg));
}

.dealt .slot {
  opacity: 1;
  transform: none;
  transition:
    transform 0.55s var(--out) calc(var(--i) * 80ms),
    opacity 0.2s calc(var(--i) * 80ms);
}

.turn {
  height: 100%;
}

.back {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  color: var(--cyan);
  background:
    repeating-linear-gradient(90deg, color-mix(in srgb, var(--blue) 16%, transparent) 0 1px, transparent 1px 12.5%),
    repeating-linear-gradient(color-mix(in srgb, var(--blue) 16%, transparent) 0 1px, transparent 1px 7.8%),
    var(--plate-solid);
  border: 1px solid var(--cyan);
  box-shadow:
    inset 0 0 50px color-mix(in srgb, var(--blue) 30%, transparent),
    0 0 24px -8px var(--cyan);
  transition:
    transform 0.25s var(--out),
    box-shadow 0.25s;
}

.back:hover,
.back:focus-visible {
  transform: translateY(-10px) rotateX(9deg);
  box-shadow:
    inset 0 0 60px color-mix(in srgb, var(--blue) 55%, transparent),
    0 0 46px -4px var(--cyan);
}

/* It knows what it is. It is deciding whether to tell you. */
.back.heating {
  animation: tremble 0.12s linear infinite;
}

.back.heating:not([data-rarity='3']) {
  --shake: 3px;
  color: var(--rarity);
  border-color: var(--rarity);
  box-shadow:
    inset 0 0 70px color-mix(in srgb, var(--rarity) 55%, transparent),
    0 0 50px color-mix(in srgb, var(--rarity) 70%, transparent);
}

.back.heating[data-rarity='5'] {
  --shake: 6px;
  box-shadow:
    inset 0 0 110px color-mix(in srgb, var(--rarity) 85%, transparent),
    0 0 110px var(--rarity);
  transition-duration: 0.9s;
}

@keyframes tremble {
  0%,
  100% {
    transform: translate(0, 0);
  }
  25% {
    transform: translate(calc(var(--shake, 1.5px) * -1), var(--shake, 1.5px)) rotate(-0.4deg);
  }
  50% {
    transform: translate(var(--shake, 1.5px), 0) rotate(0.5deg);
  }
  75% {
    transform: translate(0, calc(var(--shake, 1.5px) * -1)) rotate(-0.3deg);
  }
}

.back svg {
  grid-area: 1 / 1;
  width: 74%;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
  stroke-linejoin: round;
}

.face {
  grid-area: 1 / 1;
  font-size: calc(var(--card) * 0.24);
  font-weight: 900;
  color: var(--text);
  text-shadow: 0 0 18px var(--void), 0 0 6px var(--void);
}

.brand {
  position: absolute;
  bottom: 5%;
  font-family: var(--display);
  font-weight: 800;
  font-size: calc(var(--card) * 0.075);
}

.front {
  height: 100%;
  animation: turn 0.5s var(--out) both;
}

.front > * {
  height: 100%;
}

@keyframes turn {
  from {
    transform: rotateY(-110deg) scale(1.12);
    filter: brightness(3);
  }
}

.sheets {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(21rem, 100%), 26rem));
  justify-content: center;
  align-items: start;
  gap: var(--sp-4);
}

/* ---------- effects ---------- */

.splashing > :not(.splash):not(.flash) {
  visibility: hidden;
}

.splash {
  position: fixed;
}

.flash {
  position: fixed;
  inset: 0;
  z-index: 10;
  pointer-events: none;
  background: radial-gradient(circle, var(--white), color-mix(in srgb, var(--rarity) 85%, transparent) 55%, transparent);
  animation: flash 0.55s ease-out both;
}

@keyframes flash {
  to {
    opacity: 0;
  }
}

.shaking {
  animation: shake 0.42s linear;
}

@keyframes shake {
  15% {
    transform: translate(-9px, 6px);
  }
  30% {
    transform: translate(8px, -7px);
  }
  45% {
    transform: translate(-6px, -4px);
  }
  60% {
    transform: translate(5px, 4px);
  }
  80% {
    transform: translate(-2px, 2px);
  }
}

.crash {
  position: fixed;
  inset: 0;
  z-index: 11;
  display: grid;
  place-content: center;
  gap: var(--sp-3);
  text-align: center;
  font-size: 1.1rem;
  background:
    repeating-linear-gradient(transparent 0 6px, color-mix(in srgb, var(--white) 5%, transparent) 6px 9px),
    var(--crash);
  animation: tear 0.23s steps(3) infinite;
}

.crash p {
  font-size: clamp(3.5rem, 15vw, 13rem);
  font-weight: 900;
  line-height: 0.9;
  text-shadow:
    -7px 0 var(--red),
    7px 0 var(--cyan);
}

@keyframes tear {
  0% {
    clip-path: inset(0);
    transform: none;
  }
  40% {
    clip-path: polygon(0 0, 100% 0, 100% 31%, 97% 31%, 97% 44%, 100% 44%, 100% 100%, 3% 100%, 3% 62%, 0 62%);
    transform: translateX(-12px) skewX(1.5deg);
  }
  80% {
    transform: translateX(14px) skewX(-2deg);
  }
}

@media (max-width: 860px) {
  .is-cards,
  .is-results {
    min-height: 100dvh;
    padding-bottom: calc(var(--gutter) + env(safe-area-inset-bottom, 0px));
  }
  .show > .cards {
    --card: min(calc((100vw - 2 * var(--gutter) - 2 * 0.6rem) / 3), calc((100dvh - 14rem) * 0.29));
    gap: 0.6rem;
  }
  .show > .n1 {
    --card: min(76vw, calc((100dvh - 14rem) * 0.6));
  }
  .show > .n2,
  .show > .n4 {
    --card: min(calc((100vw - 2 * var(--gutter) - 0.6rem) / 2), calc((100dvh - 14rem) * 0.29));
  }
  .foot .btn {
    flex: 1 1 auto;
  }
}
</style>
