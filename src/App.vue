<script setup lang="ts">
import { computed, watch } from 'vue'
import { MOODS } from './arena/moods'
import { setRestingMood } from './arena/useArena'
import { muted, sfx, toggleMuted } from './audio/sfx'
import AnnouncerBubble from './components/AnnouncerBubble.vue'
import ArenaCanvas from './components/ArenaCanvas.vue'
import BlueprintFilters from './components/BlueprintFilters.vue'
import CodexView from './components/CodexView.vue'
import DraftView from './components/DraftView.vue'
import FileDrop from './components/FileDrop.vue'
import LedgerView from './components/LedgerView.vue'
import SaveChip from './components/SaveChip.vue'
import SessionView from './components/SessionView.vue'
import SponsorTicker from './components/SponsorTicker.vue'
import SummonView from './components/SummonView.vue'
import { useNav, type TabId } from './composables/useNav'
import { useSession } from './composables/useSession'
import { standby, toggleStandby } from './composables/useStandby'
import { isLateNight } from './data/defaults'
import EggHost from './eggs/EggHost.vue'

const session = useSession()
const { tab, go } = useNav()

const tabs: { id: TabId; label: string; icon: string }[] = [
  { id: 'draft', label: 'Draft', icon: 'M5 4h9v14H5zM10 7l8 2-3 12-8-2' },
  { id: 'summon', label: 'Summon', icon: 'M12 2l9 5v10l-9 5-9-5V7zM12 2 7 14h10zM7 14l5 8 5-8' },
  { id: 'codex', label: 'Codex', icon: 'M4 4h6v7H4zM14 4h6v7h-6zM4 14h6v7H4zM14 14h6v7h-6z' },
  { id: 'ledger', label: 'Ledger', icon: 'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5' },
  { id: 'session', label: 'Session', icon: 'M4 4h13l3 3v13H4zM8 4v5h7V4M7 20v-7h10v7' },
]
const views = { draft: DraftView, summon: SummonView, codex: CodexView, ledger: LedgerView, session: SessionView }

const drawCount = computed(() => session.state.draws.length)

function visit(id: TabId) {
  if (id === tab.value) return
  sfx.tap()
  go(id)
}

function changeStandby() {
  toggleStandby()
  if (standby.value) sfx.close()
  else sfx.mic()
}

watch(tab, (id) => setRestingMood(id === 'summon' ? MOODS.stage : MOODS.page), { immediate: true })
</script>

<template>
  <ArenaCanvas />
  <BlueprintFilters />

  <header class="top">
    <p class="logo">EVEN<i>//</i>ODDS</p>
    <p class="live" :class="{ standby }">
      <button
        type="button"
        :aria-pressed="standby"
        aria-label="Stand by"
        :title="standby ? 'Standing by: the show stays quiet until you use it. Click to go live.' : 'Live. Click to stand by, and the show stays quiet while you do something else.'"
        @click="changeStandby"
      >{{ standby ? 'STAND BY' : 'LIVE' }}</button>
      <span>{{ isLateNight() ? 'The Thunderdome after dark' : `The Thunderdome, season 41, round ${session.state.round}` }}</span>
    </p>

    <nav aria-label="Sections">
      <button v-for="item in tabs" :key="item.id" type="button" :aria-current="tab === item.id ? 'page' : undefined" @click="visit(item.id)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="item.icon" /></svg>
        <span>{{ item.label }}</span>
        <b v-if="item.id === 'ledger' && drawCount" class="num">{{ drawCount }}</b>
      </button>
    </nav>

    <button class="sound" type="button" :aria-pressed="!muted" :aria-label="muted ? 'Turn sound on' : 'Turn sound off'" @click="toggleMuted">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9z" />
        <path v-if="muted" d="M17 9l5 6M22 9l-5 6" />
        <path v-else d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11" />
      </svg>
    </button>
  </header>

  <main :class="`on-${tab}`">
    <Transition name="cut" mode="out-in"><component :is="views[tab]" :key="tab" /></Transition>
  </main>

  <footer v-if="tab !== 'summon'">
    <SponsorTicker />
    <SaveChip />
  </footer>

  <AnnouncerBubble :style="{ '--booth': tab === 'summon' ? 'var(--booth-summon)' : 'var(--booth-page)' }" />
  <FileDrop />
  <EggHost />
</template>

<style scoped>
.top {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: var(--sp-5);
  height: var(--head-h);
  padding: 0 var(--gutter);
  transition: opacity 0.25s;
}

main {
  min-height: calc(100dvh - var(--head-h) - 5rem);
}

/* Scrolling pages run under the header, so it needs something to stand on there. */
.top:has(+ main:not(.on-summon)) {
  background: linear-gradient(var(--void) 60%, transparent);
}

.logo {
  font-family: var(--display);
  font-size: clamp(1.25rem, 2.2vw, 1.75rem);
  font-weight: 900;
  white-space: nowrap;
}

.logo i {
  margin: 0 0.06em;
  font-style: normal;
  color: var(--cyan);
}

.live {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.95rem;
  color: var(--text-dim);
  white-space: nowrap;
}

.live button {
  position: relative;
  padding: 0.1rem 0.5rem;
  font-weight: 700;
  color: var(--white);
  background: var(--red);
  animation: tally 2.4s steps(1) infinite;
}

/* A thumb needs more to aim at than the badge itself. */
.live button::after {
  content: '';
  position: absolute;
  inset: -0.6rem -0.3rem;
}

.live button:hover {
  background: color-mix(in srgb, var(--red) 75%, var(--white));
}

.live.standby button {
  color: var(--void);
  background: var(--text-dim);
  animation: none;
}

@keyframes tally {
  0%,
  88% {
    opacity: 1;
  }
  90%,
  100% {
    opacity: 0.45;
  }
}

nav {
  display: flex;
  margin-left: auto;
}

nav button {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  height: 2.75rem;
  padding: 0 1.15rem;
  font-family: var(--display);
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--text-dim);
  clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
  transition:
    color 0.15s,
    background 0.15s;
}

nav button:hover {
  color: var(--text);
  background: color-mix(in srgb, var(--blue) 26%, transparent);
}

nav [aria-current] {
  color: var(--void) !important;
  background: var(--cyan) !important;
}

nav b {
  font-size: 0.95rem;
  color: var(--yellow);
}

nav [aria-current] b {
  color: var(--void);
}

nav svg {
  display: none;
}

svg {
  width: 1.5rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.sound {
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  color: var(--cyan);
}

.sound[aria-pressed='false'] {
  color: var(--text-faint);
}

.sound:hover {
  color: var(--text);
}

footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3) var(--sp-5);
  max-width: 88rem;
  margin: 0 auto;
  padding: var(--sp-4) var(--gutter) calc(var(--sp-5) + var(--tabs-h));
}

.cut-enter-active {
  transition:
    opacity 0.22s,
    transform 0.3s var(--out);
}

.cut-leave-active {
  transition: opacity 0.1s;
}

.cut-enter-from {
  opacity: 0;
  transform: translateY(14px);
}

.cut-leave-to {
  opacity: 0;
}

@media (max-width: 860px) {
  .top {
    gap: var(--sp-3);
  }

  .live span {
    display: none;
  }

  .sound {
    margin-left: auto;
  }

  nav {
    position: fixed;
    inset: auto 0 0;
    z-index: 21;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    height: var(--tabs-h);
    margin: 0;
    padding-bottom: env(safe-area-inset-bottom, 0px);
    background: var(--plate-solid);
    border-top: 1px solid var(--line-bright);
  }

  nav button {
    position: relative;
    flex-direction: column;
    justify-content: center;
    gap: 0.1rem;
    height: 100%;
    padding: 0;
    font-size: 0.875rem;
    clip-path: none;
  }

  nav svg {
    display: block;
    width: 1.4rem;
  }

  nav b {
    position: absolute;
    top: 0.2rem;
    left: calc(50% + 0.8rem);
    font-size: 0.875rem;
  }
}
</style>

<style>
:root {
  --booth-summon: calc(6.4rem + var(--gutter) * 1.7);
  --booth-page: var(--gutter);
}

@media (max-width: 860px) {
  :root {
    --booth-summon: calc(var(--tabs-h) + 9.4rem);
    --booth-page: calc(var(--tabs-h) + 0.75rem);
  }
}

/* A summon owns the whole screen: the page steps out and only the arena stays. */
.showtime #app > :is(.top, main, footer) {
  opacity: 0;
  visibility: hidden;
}

/* ...except the announcer, who slides down beside the buttons to stay off the cards. */
.showtime #app > .booth {
  bottom: var(--gutter);
  width: min(24rem, calc((100vw - 32rem) / 2));
  min-width: 17rem;
}
</style>
