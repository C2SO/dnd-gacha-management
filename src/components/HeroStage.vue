<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { Unit } from '../types'
import { useSession } from '../composables/useSession'
import { damageLine, splitName } from '../utils/unitPresentation'
import { focusFor } from '../utils/portrait'
import { reducedMotion } from '../utils/motion'
import FigureArt from './FigureArt.vue'

/**
 * The banner's headliners. One stands in the light with live callouts while the next two wait
 * behind, and they trade places every few seconds. Anyone not drawn yet is a silhouette, and
 * their callouts admit nothing.
 *
 * A `guest` is called up out of turn and holds the light for as long as they are asked for.
 */
const props = defineProps<{ cast: Unit[]; guest?: Unit | null }>()
const emit = defineEmits<{ lead: [unitId: number] }>()
const session = useSession()

const ROTATE_MS = 9000
/** Long enough that sweeping across a row of guests does not strobe the stage. */
const SETTLE_MS = 80
const index = ref(0)
/** A guest with no turn of their own in the cast. They stand in for whoever's turn it is. */
const standIn = shallowRef<Unit | null>(null)
const root = ref<HTMLElement | null>(null)
const box = ref({ w: 0, h: 0 })
const natural = ref({ w: 0, h: 0 })

const at = (offset: number) => props.cast[(index.value + offset) % props.cast.length]
const hero = computed(() => standIn.value ?? at(0))
const left = computed(() => (props.cast.length > 2 ? at(2) : null))
const right = computed(() => (props.cast.length > 1 ? at(1) : null))
const calls = computed(() => {
  const unit = hero.value
  const shown = session.disclosure(unit)
  if (shown === 'full') {
    return [
      { title: splitName(unit.name).base, detail: `${unit.game}, ${unit.rarity}★ ${unit.role}` },
      { title: unit.hp, detail: 'hit points' },
      { title: unit.damage || unit.ac, detail: unit.damage ? unit.damageType || damageLine(unit) : 'armor' },
    ]
  }
  return [
    shown === 'listed' ? { title: splitName(unit.name).base, detail: `${unit.rarity}★, not drawn yet` } : { title: '???', detail: 'not drawn yet' },
    { title: '??', detail: 'hit points' },
    { title: '??', detail: 'damage' },
  ]
})
const isDrawn = (unit: Unit) => session.disclosure(unit) === 'full'
const known = computed(() => isDrawn(hero.value))

let timer: ReturnType<typeof setInterval> | undefined
function restart() {
  clearInterval(timer)
  if (props.guest || reducedMotion()) return
  timer = setInterval(() => {
    if (document.hidden) return
    standIn.value = null
    index.value = (index.value + 1) % props.cast.length
  }, ROTATE_MS)
}

/** Skips ahead to their next turn if they have one, so nobody waits behind themselves. */
function callUp(unit: Unit) {
  const turns = props.cast.findIndex((_, i) => at(i).id === unit.id)
  standIn.value = turns < 0 ? unit : null
  if (turns > 0) index.value = (index.value + turns) % props.cast.length
}

let settle: ReturnType<typeof setTimeout> | undefined
watch(
  () => props.guest,
  (guest) => {
    restart()
    // When they are let go they keep the light for one full turn, and the show moves on from there.
    // A tap lets go before the stage has settled, so that must not cancel it.
    if (!guest) return
    clearTimeout(settle)
    settle = setTimeout(() => callUp(guest), SETTLE_MS)
  },
)

watch(
  () => props.cast.map((u) => u.id).join(),
  () => {
    index.value = 0
    standIn.value = null
    restart()
  },
)
watch(
  () => hero.value.id,
  (id) => emit('lead', id),
  { immediate: true },
)
watch(
  () => hero.value.id,
  () => (natural.value = { w: 0, h: 0 }),
)

const observer = new ResizeObserver(([entry]) => {
  box.value = { w: entry.contentRect.width, h: entry.contentRect.height }
})
onMounted(() => {
  if (root.value) observer.observe(root.value)
  restart()
})
onBeforeUnmount(() => {
  observer.disconnect()
  clearInterval(timer)
  clearTimeout(settle)
})

/** Where the art actually landed inside the box, so overlays can point at parts of it. */
const placed = computed(() => {
  const { w, h } = box.value
  const { w: nw, h: nh } = natural.value
  const focus = focusFor(hero.value)
  if (!w || !nw || !focus) return null
  const heroW = Math.max(w * 0.5, Math.min(320, w))
  const scale = Math.min(heroW / nw, h / nh)
  const [width, height] = [nw * scale, nh * scale]
  const x = (w - width) / 2
  const y = h - height
  const face = { x: x + (width * focus[0]) / 100, y: y + (height * focus[1]) / 100 }
  const reach = Math.max(34, ((width * focus[2]) / 100) * 0.95)
  return { x, y, width, height, face, reach }
})

const LABELS = [0.12, 0.47, 0.71]
const leaders = computed(() => {
  const p = placed.value
  if (!p) return []
  const { w, h } = box.value
  const end = w / 2 + Math.min(Math.max(w * 0.19, 170), 280) - 6
  const starts = [
    { x: p.face.x + p.reach + 8, y: p.face.y },
    { x: p.face.x + p.reach * 0.9, y: p.y + p.height * 0.5 },
    { x: p.face.x + p.reach * 0.7, y: p.y + p.height * 0.69 },
  ]
  return LABELS.map((level, i) => {
    const from = { x: Math.min(starts[i].x, end - 60), y: starts[i].y }
    const y = h * level + 26
    const knee = Math.min(Math.abs(y - from.y), 28)
    return { from, path: `M${from.x} ${from.y}H${end - 24 - knee}L${end - 24} ${y}H${end}`, tail: { x: end, y } }
  })
})
</script>

<template>
  <div ref="root" class="hero">
    <div v-if="left" class="flank is-left" :class="{ drawn: isDrawn(left) }">
      <FigureArt :key="left.id" :unit="left" :look="isDrawn(left) ? 'color' : 'blueprint'" :anonymous="!isDrawn(left)" />
    </div>
    <div v-if="right" class="flank is-right" :class="{ drawn: isDrawn(right) }">
      <FigureArt :key="right.id" :unit="right" :look="isDrawn(right) ? 'color' : 'blueprint'" :anonymous="!isDrawn(right)" />
    </div>

    <div class="pad" aria-hidden="true"><i></i><i></i><i></i></div>

    <div :key="hero.id" class="lead">
      <FigureArt
        :unit="hero"
        :look="known ? 'scan' : 'blueprint'"
        :alt="known ? hero.name : ''"
        :anonymous="!known"
        @size="(w, h) => (natural = { w, h })"
      />
    </div>

    <svg v-if="placed" :key="`o${hero.id}`" class="marks" aria-hidden="true">
      <g :transform="`translate(${placed.face.x} ${placed.face.y})`" class="reticle">
        <path
          v-for="[sx, sy] in [[-1, -1], [1, -1], [-1, 1], [1, 1]]"
          :key="`${sx}${sy}`"
          :d="`M${sx * placed.reach} ${sy * placed.reach * 0.55}V${sy * placed.reach}H${sx * placed.reach * 0.55}`"
        />
      </g>
      <g v-for="(l, i) in leaders" :key="i" class="leader" :style="{ animationDelay: `${0.5 + i * 0.14}s` }">
        <path :d="l.path" pathLength="1" />
        <circle :cx="l.from.x" :cy="l.from.y" r="3.5" />
      </g>
    </svg>

    <div :key="`c${hero.id}`" class="calls">
      <p v-for="(call, i) in calls" :key="i" class="call" :class="{ big: i }"><b>{{ call.title }}</b>{{ call.detail }}</p>
    </div>
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  height: 100%;
}

.lead {
  --seam: 0%;
  position: absolute;
  inset: 0;
  width: max(50%, min(20rem, 100%));
  margin: 0 auto;
  animation:
    materialize 0.9s var(--out) both,
    hover-idle 6s ease-in-out 0.9s infinite alternate;
  will-change: transform;
}

.lead :deep(.as-color) {
  filter: drop-shadow(-2px 0 0 color-mix(in srgb, var(--red) 70%, transparent)) drop-shadow(2px 0 0 color-mix(in srgb, var(--cyan) 75%, transparent))
    drop-shadow(0 0 22px color-mix(in srgb, var(--blue) 80%, transparent));
}

@keyframes materialize {
  from {
    --seam: 100%;
  }
  to {
    --seam: 0%;
  }
}

@keyframes hover-idle {
  to {
    transform: translateY(-9px);
  }
}

.flank {
  position: absolute;
  bottom: 4%;
  width: 34%;
  height: 76%;
  opacity: 0.8;
  animation: fade 0.8s both;
}

.is-left {
  left: 14%;
  opacity: 0.55;
}

.is-right {
  right: 9%;
  height: 80%;
}

@keyframes fade {
  from {
    opacity: 0;
  }
}

/* In color, but still waiting for their turn in the light. */
.flank.drawn {
  filter: brightness(0.62) saturate(0.8);
}

/* The projector the hero stands on. */
.pad {
  position: absolute;
  left: 50%;
  bottom: -2.2rem;
  width: min(30rem, 78%);
  aspect-ratio: 5;
  translate: -50% 0;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--cyan) 38%, transparent), transparent);
}

.pad::before {
  content: '';
  position: absolute;
  inset: auto 14% 50%;
  height: 22rem;
  background: linear-gradient(to top, color-mix(in srgb, var(--cyan) 24%, transparent), transparent);
  clip-path: polygon(0 0, 100% 0, 86% 100%, 14% 100%);
}

.pad i {
  position: absolute;
  inset: 0;
  border: 2px solid var(--cyan);
  border-radius: 50%;
}

.pad i:nth-child(2) {
  inset: 11%;
  border-style: dashed;
  border-width: 1px;
}

.pad i:nth-child(3) {
  inset: 21%;
  border-width: 3px;
  box-shadow: 0 0 22px var(--cyan);
}

.marks {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.marks path {
  fill: none;
  stroke: var(--cyan);
  stroke-width: 1.5;
}

.marks circle {
  fill: var(--cyan);
}

.reticle path {
  stroke: var(--yellow);
  stroke-width: 2.5;
}

.reticle {
  animation: fade 0.3s 0.75s both;
}

.leader {
  animation: fade 0.35s both;
}

.call {
  position: absolute;
  left: calc(50% + clamp(170px, 19%, 280px));
  /* Everything between here and the banner column, and no more. */
  max-width: min(12rem, calc(50% - clamp(170px, 19%, 280px) - 16.8rem));
  padding: 0.5rem 0.9rem;
  font-size: 0.9rem;
  line-height: 1.2;
  color: var(--text-dim);
  background: var(--plate);
  border-left: 3px solid var(--cyan);
  animation: unfold 0.4s var(--out) both;
}

.call:nth-child(1) {
  top: 12%;
  animation-delay: 0.6s;
}

.call:nth-child(2) {
  top: 47%;
  animation-delay: 0.74s;
}

.call:nth-child(3) {
  top: 71%;
  animation-delay: 0.88s;
}

.call b {
  display: block;
  font-family: var(--display);
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1;
  color: var(--text);
}

.call.big b {
  font-size: 1.9rem;
}

@keyframes unfold {
  from {
    clip-path: inset(0 100% 0 0);
  }
  to {
    clip-path: inset(0);
  }
}

@media (max-width: 1240px) {
  .calls,
  .leader {
    display: none;
  }
}

@media (max-width: 860px) {
  .flank {
    width: 44%;
    opacity: 0.5;
  }
  .is-left {
    left: -12%;
  }
  .is-right {
    right: -12%;
  }
  .pad {
    bottom: -1.2rem;
  }
}
</style>
