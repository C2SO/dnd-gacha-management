<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { overRedTrail } from '../arena/useArena'
import { sfx } from '../audio/sfx'
import { standby } from '../composables/useStandby'
import { reducedMotion } from '../utils/motion'
import { useEggs } from './useEggs'
import WatchingCrowd from './WatchingCrowd.vue'

/** Listens for the secret handshakes and puts the matching scene on. SPOILERS throughout. */
const eggs = useEggs()

const SCENES = {
  chapel: defineAsyncComponent(() => import('./UmaChapel.vue')),
  terminal: defineAsyncComponent(() => import('./HiddenTerminal.vue')),
  cycles: defineAsyncComponent(() => import('./LightCycles.vue')),
  memorial: defineAsyncComponent(() => import('./MemorialWall.vue')),
  terms: defineAsyncComponent(() => import('./TermsOfDeath.vue')),
  shop: defineAsyncComponent(() => import('./GemShop.vue')),
  synergy: defineAsyncComponent(() => import('./SynergyCard.vue')),
  'first-place': defineAsyncComponent(() => import('./FirstPlace.vue')),
  stampede: defineAsyncComponent(() => import('./UmaStampede.vue')),
  'off-air': defineAsyncComponent(() => import('./OffAir.vue')),
  everyone: defineAsyncComponent(() => import('./EveryoneIsHere.vue')),
}
const active = computed(() => (eggs.scene.value ? SCENES[eggs.scene.value.id] : null))

/** Scenes about someone in particular need to know who; the rest take no props. */
const details = computed(() => (eggs.scene.value && Object.keys(eggs.scene.value).length > 1 ? { scene: eggs.scene.value } : {}))

const PASSWORD = 'praise'
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']
const IDLE_MS = 180_000
/** One visit is a joke. Every few minutes for a whole fight is a problem. */
const AUDIENCE_REST_MS = 20 * 60_000

let typed = ''
let combo = 0
const watched = ref(false)
let idle: ReturnType<typeof setTimeout> | undefined
let lastVisit = -Infinity

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

function onKey(event: KeyboardEvent) {
  stir()
  if (eggs.scene.value || isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey) return

  if (event.key === '`' || event.key === '~') {
    event.preventDefault()
    sfx.open()
    return eggs.play({ id: 'terminal' })
  }

  combo = event.key === KONAMI[combo] ? combo + 1 : event.key === KONAMI[0] ? 1 : 0
  if (combo === KONAMI.length) {
    combo = 0
    return eggs.play({ id: 'terms' })
  }

  if (event.key.length !== 1) return
  typed = (typed + event.key.toLowerCase()).slice(-PASSWORD.length)
  if (typed === PASSWORD) {
    typed = ''
    eggs.play({ id: 'chapel' })
  }
}

const onFloor = (event: MouseEvent) =>
  !(event.target instanceof Element && event.target.closest('button, a, input, select, label, [data-overlay], .panel')) &&
  overRedTrail(event.clientX, event.clientY)

function onClick(event: MouseEvent) {
  if (!eggs.scene.value && onFloor(event)) {
    sfx.select()
    eggs.play({ id: 'cycles' })
  }
}

let lastLook = 0
function onMove(event: PointerEvent) {
  stir()
  if (event.timeStamp - lastLook < 60) return
  lastLook = event.timeStamp
  document.body.style.cursor = !eggs.scene.value && onFloor(event) ? 'pointer' : ''
}

/** Any sign of life sends the audience back to their seats. */
function stir() {
  if (watched.value) watched.value = false
  clearTimeout(idle)
  idle = setTimeout(() => {
    const resting = performance.now() - lastVisit < AUDIENCE_REST_MS
    if (standby.value || resting || document.hidden || document.body.classList.contains('locked')) return stir()
    watched.value = true
    lastVisit = performance.now()
    sfx.whisper()
  }, IDLE_MS)
}

onMounted(() => {
  addEventListener('keydown', onKey)
  addEventListener('click', onClick)
  addEventListener('pointermove', onMove, { passive: true })
  addEventListener('pointerdown', stir, { passive: true })
  addEventListener('scroll', stir, { passive: true })
  stir()
  // Anyone who opens the console was always going to be a contender.
  console.log(
    '%cEVEN//ODDS%c\nYou are not supposed to be back here.\nThe dice are fair. We checked. You can check too: src/utils/drawEngine.ts\nWhile you are here, try the key to the left of 1.',
    'font: 900 32px sans-serif; color: #5fe3ff',
    'font: 14px monospace; color: #ff8d9d',
  )
})

onBeforeUnmount(() => {
  removeEventListener('keydown', onKey)
  removeEventListener('click', onClick)
  removeEventListener('pointermove', onMove)
  removeEventListener('pointerdown', stir)
  removeEventListener('scroll', stir)
  clearTimeout(idle)
})
</script>

<template>
  <component :is="active" v-if="active && eggs.scene.value" :key="eggs.scene.value.id" v-bind="details" @close="eggs.end" />
  <WatchingCrowd v-if="watched" :still="reducedMotion()" @leave="stir" />
  <Teleport to="body">
    <Transition name="drift">
      <p v-if="eggs.whisper.value" :key="eggs.whisper.value.key" class="whisper" role="status">{{ eggs.whisper.value.text }}</p>
    </Transition>
  </Teleport>
</template>

<style scoped>
.whisper {
  position: fixed;
  left: 50%;
  bottom: 22%;
  z-index: 120;
  width: max-content;
  max-width: min(34rem, calc(100vw - 2rem));
  padding: 0.75rem 1.25rem;
  font-size: 1.12rem;
  font-weight: 600;
  text-align: center;
  text-wrap: balance;
  background: var(--plate-solid);
  border: 1px solid var(--cyan);
  transform: translateX(-50%);
  pointer-events: none;
}

.drift-enter-active,
.drift-leave-active {
  transition:
    transform 0.5s var(--out),
    opacity 0.4s;
}

.drift-enter-from {
  opacity: 0;
  transform: translate(-50%, 24px);
}

.drift-leave-to {
  opacity: 0;
  transform: translate(-50%, -40px);
}
</style>
