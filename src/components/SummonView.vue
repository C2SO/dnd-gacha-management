<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import type { Banner, Player, Unit } from '../types'
import { useSession } from '../composables/useSession'
import { useAnnouncer } from '../composables/useAnnouncer'
import { opensBefore } from '../data/defaults'
import { MAX_PULLS, type DrawResult } from '../utils/drawEngine'
import { sfx } from '../audio/sfx'
import { wait } from '../utils/motion'
import { isHaruUrara, isUma } from '../eggs/lore'
import PityAndGems from '../eggs/PityAndGems.vue'
import { useCelebrations } from '../eggs/useCelebrations'
import { useEggs } from '../eggs/useEggs'
import HeroStage from './HeroStage.vue'
import PoolMeter from './PoolMeter.vue'
import Portrait from './Portrait.vue'
import SummonCeremony from './SummonCeremony.vue'
import VitalLine from './VitalLine.vue'

const session = useSession()
const { state } = session
const eggs = useEggs()
const announcer = useAnnouncer()
const celebrations = useCelebrations()

const playerId = ref(state.players[0]?.id ?? '')
const bannerId = ref(session.banners.value[0]?.id ?? 1)
const pullCount = ref(1)

// Keep the choices pointing at something real after an import or a roster edit.
watch(
  () => state.players.map((p) => p.id).join(),
  () => {
    if (!state.players.some((p) => p.id === playerId.value)) playerId.value = state.players[0]?.id ?? ''
  },
  { immediate: true },
)
watch(
  () => session.banners.value.map((b) => b.id).join(),
  () => {
    if (!session.banners.value.some((b) => b.id === bannerId.value)) {
      bannerId.value = session.banners.value[0]?.id ?? 1
    }
  },
  { immediate: true },
)

const player = computed(() => state.players.find((p) => p.id === playerId.value))
const banner = computed(() => session.banners.value.find((b) => b.id === bannerId.value))
const remaining = computed(() => session.remainingOn(bannerId.value))
const open = computed(() => session.isOpen(bannerId.value))
/** What was asked for, or whatever is left. The wish survives a visit to a nearly empty banner. */
const count = computed(() => Math.max(1, Math.min(pullCount.value, remaining.value)))
const canSummon = computed(() => !!player.value && !!banner.value && open.value && remaining.value > 0)

const button = computed(() => {
  if (!open.value) return { title: 'LOCKED', detail: `opens before round ${opensBefore(bannerId.value)}` }
  if (!canSummon.value) return { title: 'SOLD OUT', detail: 'pick another banner' }
  return { title: `SUMMON ×${count.value}`, detail: `for ${player.value?.name || 'Unnamed'}` }
})

function standing(id: number): string {
  if (!session.isOpen(id)) return `From round ${opensBefore(id)}`
  const left = session.remainingOn(id)
  return left ? `${left} left` : 'Sold out'
}

const topOf = (units: Unit[]) => {
  const best = Math.max(0, ...units.map((u) => u.rarity))
  return units.filter((u) => u.rarity === best)
}

/** Everyone drawn from a banner, newest first. */
const drawnFrom = (id: number): Unit[] =>
  state.draws
    .flatMap((d) => session.unitById.value.get(d.unitId) ?? [])
    .filter((u) => u.bannerId === id)
    .reverse()

/**
 * Who is still waiting on a banner. While the roster is secret this is all of them in a fixed
 * shuffle, because picking out the best would give their rarity away.
 */
function waitingOn(id: number): Unit[] {
  const left = state.catalog.filter((u) => u.bannerId === id && !u.retired && !session.takenUnitIds.value.has(u.id))
  return state.rosterKnown ? topOf(left) : left.sort((a, b) => ((a.id * 7919) % 97) - ((b.id * 7919) % 97))
}

/**
 * Who stands on the stage. Three show at a time, so the drawn and the waiting take turns, and the
 * pattern runs until both lists come out even: that way it loops without anyone meeting themselves.
 */
function castOf(id: number): Unit[] {
  const drawn = drawnFrom(id)
  const waiting = waitingOn(id)
  if (!waiting.length) return topOf(drawn)
  if (!drawn.length) return waiting

  const [few, many] = drawn.length < waiting.length ? [drawn, waiting] : [waiting, drawn]
  const cast: Unit[] = []
  if (few.length === 1) {
    // One of them and two of the others at any moment, unless there is only one of each.
    const rounds = many.length === 1 ? 1 : many.length % 2 ? many.length : many.length / 2
    for (let i = 0; i < rounds; i++) {
      const pair = many.length === 1 ? many : [many[(2 * i) % many.length], many[(2 * i + 1) % many.length]]
      cast.push(few[0], ...pair)
    }
  } else {
    let length = many.length
    while (length % few.length) length += many.length
    for (let i = 0; i < length; i++) cast.push(few[i % few.length], many[i % many.length])
  }
  // Whoever was drawn last opens the show.
  const lead = cast.indexOf(drawn[0])
  return [...cast.slice(lead), ...cast.slice(0, lead)]
}
const cast = computed(() => castOf(bannerId.value))
/** Who has the light on stage, and so which cell of the meter is lit. */
const leadId = ref(0)
/** Whoever is being pointed at in the meter. The stage calls them up. */
const guest = shallowRef<Unit | null>(null)

/** A banner is fronted by whoever has been drawn from it, best first. Until then, by a silhouette. */
function facesOf(id: number): Unit[] {
  const best = drawnFrom(id).sort((a, b) => b.rarity - a.rarity)
  return best.length ? best.slice(0, 3) : waitingOn(id).slice(0, 1)
}
const faces = computed(() => new Map(session.banners.value.map((b) => [b.id, facesOf(b.id)])))
/** Narrower slices need to move in closer to keep the faces the same size. */
const FACE_ZOOM = [0.44, 0.66, 0.92]

interface Show {
  key: number
  results: DrawResult[]
  player: Player
  banner: Banner
  /** Plays whatever this summon completed. Set up before it, called once the cards are up. */
  celebrate: () => boolean
}
const show = shallowRef<Show | null>(null)

function pick(change: () => void) {
  sfx.select()
  change()
}

function summon() {
  if (!canSummon.value || !player.value || !banner.value) return sfx.deny()
  const celebrate = celebrations.snapshot()
  announcer.setQuiet(true)
  // The draw is rolled and recorded here, before a single particle moves.
  const outcome = session.summon(playerId.value, bannerId.value, count.value)
  if (!outcome.results.length) return
  show.value = {
    key: Date.now(),
    results: outcome.results,
    player: player.value,
    banner: banner.value,
    celebrate,
  }
}

/** Every card is face up: time for whatever this particular summon has earned. */
function onRevealed(celebrated: ReadonlySet<number>) {
  const current = show.value
  if (!current) return
  const units = current.results.map((r) => r.unit)

  const haru = units.find((u) => isHaruUrara(u) && !celebrated.has(u.id))
  if (haru) eggs.play({ id: 'first-place', unit: haru })

  const umas = units.filter(isUma)
  if (umas.length >= 3) eggs.play({ id: 'stampede', units: umas })

  const full = current.celebrate()

  const fives = units.filter((u) => u.rarity === 5).length
  const dud = units.length > 2 && units.every((u) => u.rarity === 3)
  remark = () => announcer.cue(full ? 'full' : fives > 1 ? 'jackpot' : fives ? 'five' : dud ? 'dud' : 'draw', current.player.name)
  // Phones have no room for a heckler beside five cards, so there it waits for the exit. Elsewhere
  // he lets the last card settle and any scene finish before opening his mouth.
  if (matchMedia('(max-width: 860px)').matches) return
  void eggs
    .quiet()
    .then(() => wait(1600))
    .then(() => show.value?.key === current.key && speakUp())
}

let remark: (() => void) | null = null
function speakUp() {
  announcer.setQuiet(false)
  remark?.()
  remark = null
}

function leave() {
  show.value = null
  speakUp()
}

async function again() {
  await eggs.quiet()
  // Too late for that one now; talking over the next would be worse.
  remark = null
  leave()
  summon()
}
</script>

<template>
  <section class="summon" aria-label="Summon">
    <div class="stage">
      <HeroStage v-if="cast.length" :key="bannerId" class="hero" :cast="cast" :guest="guest" @lead="(id) => (leadId = id)" />
    </div>

    <div class="info">
      <p class="count">Banner {{ bannerId }}</p>
      <h1 v-fit>{{ banner?.name }}</h1>
      <PoolMeter :banner-id="bannerId" :lit="leadId" @point="(unit) => (guest = unit)" />
      <PityAndGems :contender="player" />
    </div>

    <div class="side">
      <div class="banners" role="group" aria-label="Banner">
        <button
          v-for="b in session.banners.value"
          :key="b.id"
          type="button"
          class="banner"
          :class="{ on: b.id === bannerId, locked: !session.isOpen(b.id) }"
          :aria-pressed="b.id === bannerId"
          @click="pick(() => (bannerId = b.id))"
        >
          <span class="faces">
            <Portrait
              v-for="(unit, i) in faces.get(b.id)"
              :key="unit.id"
              :class="{ spare: i === 2 }"
              :unit="unit"
              :look="session.disclosure(unit) === 'full' ? 'color' : 'blueprint'"
              :zoom="FACE_ZOOM[(faces.get(b.id)?.length ?? 1) - 1]"
              :level="46"
              anonymous
            />
          </span>
          <b>{{ b.name }}</b>
          <span>{{ standing(b.id) }}</span>
        </button>
      </div>

      <button class="survivors" type="button" @click="eggs.play({ id: 'memorial' })">
        <b class="num">0</b>
        <span>survivors last season. Thanks for watching!</span>
      </button>
    </div>

    <div class="dock">
      <div class="crew" role="group" aria-label="Contender">
        <button
          v-for="(p, i) in state.players"
          :key="p.id"
          type="button"
          class="member"
          :class="{ on: p.id === playerId, fallen: p.fallen }"
          :aria-pressed="p.id === playerId"
          @click="pick(() => (playerId = p.id))"
        >
          <b>{{ p.name || 'Unnamed' }}</b>
          <span>{{ p.className ?? 'No class' }}, {{ p.fallen ? 'dead' : 'alive' }}</span>
          <VitalLine :fallen="p.fallen" :offset="i" />
        </button>
      </div>

      <div class="count-pick" role="group" aria-label="Number of draws">
        <button
          v-for="n in MAX_PULLS"
          :key="n"
          type="button"
          class="num"
          :class="{ on: remaining && count === n }"
          :aria-pressed="remaining > 0 && count === n"
          :disabled="n > remaining"
          :aria-label="`${n} ${n === 1 ? 'draw' : 'draws'}`"
          @click="pick(() => (pullCount = n))"
        >
          {{ n }}
        </button>
      </div>

      <button class="go" type="button" :disabled="!canSummon" @click="summon">
        <b>{{ button.title }}</b>
        <span>{{ button.detail }}</span>
      </button>
    </div>

    <SummonCeremony
      v-if="show"
      :key="show.key"
      :results="show.results"
      :player="show.player"
      :banner="show.banner"
      :repeat="count"
      :can-repeat="canSummon"
      @revealed="onRevealed"
      @again="again"
      @close="leave"
    />
  </section>
</template>

<style scoped>
.summon {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template: 1fr auto / minmax(17rem, 23rem) 1fr minmax(12rem, 14.5rem);
  gap: var(--sp-3) var(--sp-5);
  height: calc(100dvh - var(--head-h));
  min-height: 34rem;
  padding: 0 var(--gutter) calc(var(--gutter) * 0.9);
}

.stage {
  position: absolute;
  inset: calc(var(--head-h) * -0.3) 0 6.2rem;
  z-index: -1;
}

.info {
  align-self: start;
  padding-top: var(--sp-3);
}

.count {
  font-weight: 600;
  color: var(--cyan);
}

h1 {
  margin: 0.35rem 0 0.9rem;
  font-size: clamp(3rem, min(13.5vh, 7.6vw), 7.5rem);
  font-weight: 900;
  line-height: 0.84;
  letter-spacing: -0.02em;
  text-transform: uppercase;
}

.side {
  grid-column: 3;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: var(--sp-3);
  min-height: 0;
  padding-top: var(--sp-3);
}

.banners {
  display: grid;
  gap: 0.7rem;
  min-height: 0;
  overflow-y: auto;
  padding: 3px;
  margin: -3px;
}

.banner {
  position: relative;
  display: grid;
  align-content: center;
  gap: 0.3rem;
  height: clamp(4.3rem, 11.4vh, 6rem);
  padding: 0.5rem 0.8rem;
  overflow: hidden;
  background: color-mix(in srgb, var(--void) 80%, transparent);
  border: 1px solid var(--line-bright);
  border-left-width: 5px;
  transition:
    background 0.2s,
    border-color 0.2s,
    box-shadow 0.2s;
}

.banner:hover {
  border-color: var(--cyan);
}

.banner.on {
  background: var(--plate-lit);
  border-color: var(--cyan);
  box-shadow: 0 0 28px -8px var(--cyan);
}

.banner.locked {
  border-style: dashed;
}

.banner.locked .faces {
  opacity: 0.35;
}

.banner b {
  position: relative;
  max-width: 5.7rem;
  font-family: var(--display);
  font-size: 1.2rem;
  font-weight: 800;
  line-height: 0.98;
  text-transform: uppercase;
  overflow-wrap: anywhere;
}

.banner > span:last-child {
  position: relative;
  font-size: 0.9rem;
  color: var(--text-dim);
}

.faces {
  position: absolute;
  inset: 0 0 0 46%;
  display: flex;
  mask-image: linear-gradient(90deg, transparent, #000 22%);
}

.faces > * {
  flex: 1;
  min-width: 0;
}

.faces > * + * {
  border-left: 2px solid var(--void);
}

.survivors {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.7rem 0.9rem;
  font-size: 0.95rem;
  line-height: 1.25;
  color: var(--text-dim);
  background: var(--plate);
  border: 1px solid var(--line-bright);
}

.survivors b {
  font-size: 3.5rem;
  font-weight: 900;
  line-height: 0.8;
  color: var(--red);
}

.survivors:hover {
  border-color: var(--red);
}

/* ---------- dock ---------- */

.dock {
  grid-column: 1 / -1;
  display: flex;
  gap: 0.8rem;
  min-width: 0;
  height: 6.4rem;
}

.crew {
  display: grid;
  flex: 1;
  grid-auto-flow: column;
  grid-auto-columns: minmax(9.5rem, 1fr);
  min-width: 0;
  overflow: auto hidden;
  background: color-mix(in srgb, var(--void) 90%, transparent);
  border: 1px solid var(--line-bright);
}

.member {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 0.65rem 0.9rem 0.3rem;
  border-right: 1px solid var(--line);
  transition: background 0.15s;
}

.member:last-child {
  border-right: 0;
}

.member:hover {
  background: color-mix(in srgb, var(--blue) 16%, transparent);
}

.member.on {
  background: color-mix(in srgb, var(--blue) 32%, transparent);
  box-shadow: inset 0 3px 0 var(--cyan);
}

.member b {
  font-family: var(--display);
  font-size: 1.1rem;
  font-weight: 700;
  line-height: 1.15;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.member span {
  font-size: 0.9rem;
  color: var(--text-dim);
  white-space: nowrap;
}

.member .vital {
  margin-top: auto;
}

.member.fallen b {
  color: var(--red-soft);
}

.count-pick {
  display: grid;
  grid-template-columns: repeat(5, clamp(2.6rem, 3.5vw, 3.2rem));
  background: color-mix(in srgb, var(--void) 90%, transparent);
  border: 1px solid var(--line-bright);
}

.count-pick button {
  font-size: 1.5rem;
  font-weight: 800;
  text-align: center;
  color: var(--text-dim);
  border-right: 1px solid var(--line);
  transition: background 0.15s;
}

.count-pick button:last-child {
  border: 0;
}

.count-pick button:disabled {
  color: var(--line-bright);
  background: repeating-linear-gradient(120deg, transparent 0 6px, color-mix(in srgb, var(--line) 45%, transparent) 6px 8px);
}

.count-pick button:hover:not(:disabled) {
  color: var(--text);
  background: color-mix(in srgb, var(--blue) 20%, transparent);
}

.count-pick .on,
.count-pick .on:hover {
  color: var(--void);
  background: var(--cyan);
}

.go {
  position: relative;
  flex: none;
  width: clamp(16rem, 25.5vw, 23rem);
  padding: 0.7rem 1.5rem;
  overflow: hidden;
  color: var(--void);
  background: var(--yellow);
  clip-path: polygon(0 0, calc(100% - 26px) 0, 100% 26px, 100% 100%, 26px 100%, 0 calc(100% - 26px));
  transition: background 0.15s;
}

.go b {
  display: block;
  font-family: var(--display);
  font-size: clamp(1.9rem, 3.45vw, 3.1rem);
  font-weight: 900;
  line-height: 1.02;
  letter-spacing: -0.01em;
  white-space: nowrap;
}

.go span {
  display: block;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.go::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  height: 12px;
  background: repeating-linear-gradient(120deg, var(--void) 0 12px, transparent 12px 24px);
  background-size: 27.7px 100%;
  animation: hazard 1.1s linear infinite;
}

.go::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(105deg, transparent 42%, color-mix(in srgb, var(--white) 85%, transparent) 50%, transparent 58%);
  transform: translateX(-100%);
  animation: glint 4.5s ease-in-out infinite;
}

.go:hover:not(:disabled) {
  background: var(--white);
}

.go:active:not(:disabled) {
  transform: scale(0.985);
}

.go:disabled {
  background: var(--text-faint);
}

.go:disabled::before,
.go:disabled::after {
  animation: none;
}

@keyframes hazard {
  to {
    background-position-x: 27.7px;
  }
}

@keyframes glint {
  0%,
  72% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(100%);
  }
}

/* ---------- phones and tablets ---------- */

@media (max-width: 860px) {
  .summon {
    display: flex;
    flex-direction: column;
    gap: var(--sp-4);
    height: auto;
    min-height: calc(100dvh - var(--head-h) - var(--tabs-h));
    padding: 0 0 0;
  }

  /* Lets the banners lead and the body count trail without duplicating either. */
  .side {
    display: contents;
  }

  .banners {
    order: -1;
    padding: var(--sp-3) var(--gutter) 3px;
    margin: 0;
    grid-auto-flow: column;
    grid-auto-columns: minmax(8.6rem, 1fr);
    overflow: auto hidden;
  }

  .banner {
    height: 4.2rem;
    padding: 0.35rem 0.6rem;
  }

  .banner b {
    font-size: 1rem;
    max-width: 5.4rem;
  }

  /* Room for two faces here, not three. */
  .spare {
    display: none;
  }

  .stage {
    position: relative;
    inset: auto;
    height: min(41dvh, 25rem);
    /* The waiting blueprints lean off both edges; without this the page would scroll sideways. */
    overflow-x: clip;
  }

  .info {
    padding: 0 var(--gutter);
    margin-top: -4.5rem;
    background: linear-gradient(transparent, color-mix(in srgb, var(--void) 72%, transparent) 5rem);
  }

  .count {
    text-shadow: 0 0 8px var(--void);
  }

  h1 {
    font-size: 3.4rem;
    text-shadow: 0 0 24px var(--void);
  }

  .survivors {
    order: 1;
    margin: 0 var(--gutter);
  }

  .survivors b {
    font-size: 2.6rem;
  }

  .dock {
    order: 2;
    margin-top: auto;
    position: sticky;
    bottom: var(--tabs-h);
    z-index: 5;
    display: grid;
    grid-template-columns: 1fr 1.15fr;
    gap: 0;
    height: auto;
    background: var(--plate-solid);
    border-top: 1px solid var(--line-bright);
  }

  .crew {
    grid-column: 1 / -1;
    grid-auto-columns: minmax(8.2rem, 1fr);
    border: 0;
    border-bottom: 1px solid var(--line);
  }

  .member {
    padding: 0.5rem 0.7rem 0.1rem;
  }

  .member .vital {
    height: 1.3rem;
  }

  .count-pick {
    grid-template-columns: repeat(5, 1fr);
    border: 0;
  }

  .go {
    width: auto;
    padding: 0.55rem 1rem 1.05rem;
    clip-path: none;
  }

  .go b {
    font-size: clamp(1.35rem, 6.2vw, 2.4rem);
  }
}
</style>
