<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { DrawResult } from '../utils/drawEngine'
import { splitName } from '../utils/unitPresentation'
import { focusFor } from '../utils/portrait'
import { reducedMotion } from '../utils/motion'
import { rarityRgb, revealMood } from '../arena/moods'
import { burst, setSceneMood } from '../arena/useArena'
import { sfx } from '../audio/sfx'
import FigureArt from './FigureArt.vue'
import RarityStars from './RarityStars.vue'

/** The 5★ moment: the dome blows off, the grid turns gold, and the scan resolves into someone. */
const props = defineProps<{ result: DrawResult; contender: string; nextLabel: string }>()
defineEmits<{ next: []; skip: [] }>()

const unit = computed(() => props.result.unit)
const name = computed(() => splitName(unit.value.name))
const nextButton = ref<HTMLButtonElement | null>(null)

/** The scan stops just short of the face, leaving a strip of blueprint behind as a signature. */
const rest = computed(() => {
  const focus = focusFor(unit.value)
  return focus ? Math.max(0, Math.min(34, focus[0] - focus[2] * 0.85)) : 0
})

onMounted(() => {
  setSceneMood({ ...revealMood(5), shatter: 1 }, 2.4)
  sfx.fiveStar()
  if (!reducedMotion()) {
    setTimeout(() => sfx.scan(0.9), 650)
    burst(innerWidth * 0.57, innerHeight * 0.5, rarityRgb(5), 220, 1.5)
    setTimeout(() => burst(innerWidth * 0.57, innerHeight * 0.4, rarityRgb(5), 160, 1.1), 1350)
  }
  nextButton.value?.focus({ preventScroll: true })
})
</script>

<template>
  <div class="splash" data-rarity="5" :style="{ '--rest': `${rest}%` }">
    <div class="flash" aria-hidden="true"></div>
    <div class="ghost" aria-hidden="true"><span v-fit>{{ name.base }}</span></div>

    <div class="art">
      <FigureArt :unit="unit" look="scan" tint="gold" :alt="unit.name" />
      <span class="seam" aria-hidden="true"></span>
    </div>

    <div class="roll"><span>rolled</span><b class="num">{{ result.roll }}</b><span>on a {{ result.poolSize }}-sided die</span></div>

    <div class="plate">
      <RarityStars class="stars" :rarity="5" />
      <h2 v-fit>{{ name.base }}</h2>
      <p v-if="name.epithet" class="epithet">{{ name.epithet }}</p>
      <dl>
        <div><dd class="num">{{ unit.hp || '—' }}</dd><dt>hit points</dt></div>
        <div><dd class="num">{{ unit.ac || '—' }}</dd><dt>armor</dt></div>
        <div><dd class="num">+{{ unit.attackBonus || '0' }}</dd><dt>to hit</dt></div>
        <div><dd class="num">{{ unit.damage || '—' }}</dd><dt>{{ unit.damageType || 'damage' }}</dt></div>
      </dl>
      <p class="from">{{ unit.game }} sends its regards to {{ contender }}.</p>
    </div>

    <div class="go">
      <button class="btn" type="button" @click="$emit('skip')">Skip to results</button>
      <button ref="nextButton" class="btn solid" type="button" @click="$emit('next')">{{ nextLabel }}</button>
    </div>
  </div>
</template>

<style scoped>
.splash {
  position: absolute;
  inset: 0;
  overflow: hidden;
}

.flash {
  position: absolute;
  inset: 0;
  z-index: 9;
  background: var(--white);
  pointer-events: none;
  animation: flash 0.7s ease-out both;
}

@keyframes flash {
  to {
    opacity: 0;
  }
}

.ghost {
  position: absolute;
  top: 9%;
  left: 1.5%;
  width: 97%;
  animation: slide 1.4s var(--out) 0.1s both;
}

.ghost span {
  display: block;
  font-family: var(--display);
  font-size: min(36vw, 60vh);
  font-weight: 900;
  line-height: 0.95;
  text-transform: uppercase;
  white-space: nowrap;
  color: transparent;
  -webkit-text-stroke: 2.5px var(--r5);
  opacity: 0.75;
}

@keyframes slide {
  from {
    opacity: 0;
    transform: translateX(-9%);
  }
}

.art {
  --seam: var(--rest);
  position: absolute;
  top: 0;
  left: 57%;
  height: 117%;
  translate: -50% 0;
  animation: sweep 1.05s cubic-bezier(0.65, 0, 0.25, 1) 0.6s both;
}

@keyframes sweep {
  from {
    --seam: 100%;
  }
}

.art :deep(img) {
  max-width: none;
  width: auto;
}

.art :deep(.as-color) {
  filter: drop-shadow(0 0 28px color-mix(in srgb, var(--r5) 55%, transparent));
}

.seam {
  position: absolute;
  top: -10%;
  bottom: -10%;
  left: var(--seam);
  width: 4px;
  margin-left: -2px;
  background: var(--white);
  box-shadow:
    0 0 22px 5px var(--r5),
    0 0 90px 18px color-mix(in srgb, var(--r5) 60%, transparent);
}

.roll {
  position: absolute;
  top: 11%;
  right: calc(var(--gutter) * 1.4);
  display: grid;
  justify-items: end;
  padding: 0.6rem 1.1rem 0.7rem;
  background: var(--gold-plate);
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--gold-text);
  animation: arrive 0.6s var(--out) 1s both;
}

.roll b {
  font-size: clamp(4.5rem, 11vw, 10rem);
  font-weight: 900;
  line-height: 0.88;
  color: var(--white);
}

.plate {
  position: absolute;
  left: calc(var(--gutter) * 1.4);
  bottom: calc(var(--gutter) * 1.4);
  width: min(33rem, 44vw);
}

.plate > * {
  animation: arrive 0.6s var(--out) 0.85s both;
}

.plate > :nth-child(n + 3) {
  animation-delay: 1.05s;
}

@keyframes arrive {
  from {
    opacity: 0;
    transform: translateY(26px);
  }
}

.stars {
  font-size: 2.7rem;
  filter: drop-shadow(0 0 9px var(--r5));
}

h2 {
  margin: 0.8rem 0 0;
  font-size: clamp(3.2rem, 9vw, 8rem);
  font-weight: 900;
  line-height: 0.95;
  text-transform: uppercase;
  white-space: nowrap;
}

.epithet {
  font-size: 1.35rem;
  font-weight: 600;
  color: var(--gold-text);
}

dl {
  display: grid;
  grid-template-columns: repeat(3, 1fr) auto;
  margin-top: 1.1rem;
  background: var(--gold-plate);
  border: 1px solid var(--gold-line);
}

dl > div {
  padding: 0.55rem 0.9rem;
  border-right: 1px solid var(--gold-line);
}

dl > div:last-child {
  border: 0;
}

dl dd {
  font-size: clamp(1.4rem, 2.5vw, 2rem);
  font-weight: 800;
  line-height: 1.1;
}

dl dt {
  font-size: 0.9rem;
  color: var(--gold-text);
}

.from {
  margin-top: 0.7rem;
  padding: 0.5rem 0.9rem;
  color: var(--gold-text);
  background: var(--gold-plate);
}

.go {
  position: absolute;
  right: calc(var(--gutter) * 1.4);
  bottom: calc(var(--gutter) * 1.4);
  display: flex;
  gap: var(--sp-3);
  animation: arrive 0.5s var(--out) 1.15s both;
}

.go .btn {
  --tone: var(--r5);
  background: var(--gold-plate);
}

.go .btn:hover,
.go .solid {
  color: var(--void);
  background: var(--r5);
}

.go .solid:hover {
  background: var(--white);
}

@media (max-width: 860px) {
  .art {
    top: 4%;
    left: 50%;
    height: 74%;
  }
  .ghost {
    top: 4%;
  }
  /* One slim line, because the face is usually right where the big version would sit. */
  .roll {
    top: 0;
    right: 0;
    display: flex;
    align-items: baseline;
    gap: 0.45rem;
    padding: 0.35rem 0.9rem;
    font-size: 1rem;
  }
  .roll b {
    font-size: 1.8rem;
    line-height: 1.1;
  }
  .plate {
    left: 0;
    right: 0;
    bottom: 0;
    width: auto;
    padding: 5rem var(--gutter) calc(5.2rem + env(safe-area-inset-bottom, 0px));
    background: linear-gradient(transparent, color-mix(in srgb, var(--void) 92%, transparent) 40%);
  }
  .stars {
    font-size: 1.7rem;
  }
  h2 {
    font-size: 3.6rem;
    margin-top: 0.4rem;
  }
  dl > div {
    padding: 0.4rem 0.6rem;
  }
  .from {
    display: none;
  }
  .go {
    left: var(--gutter);
    right: var(--gutter);
    bottom: calc(1rem + env(safe-area-inset-bottom, 0px));
  }
  .go .btn {
    flex: 1;
  }
}
</style>
