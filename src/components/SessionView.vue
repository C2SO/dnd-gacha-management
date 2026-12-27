<script setup lang="ts">
import { computed, ref } from 'vue'
import { useArtDownload } from '../composables/useArtDownload'
import { useImport } from '../composables/useImport'
import { useSession } from '../composables/useSession'
import { downloadSession } from '../composables/useSessionFile'
import { opensBefore, ROUNDS } from '../data/defaults'
import { sfx } from '../audio/sfx'
import AssignAsset from './AssignAsset.vue'
import PoolMeter from './PoolMeter.vue'

const session = useSession()
const { state } = session
const { report, openFile } = useImport()
const art = useArtDownload()

const jsonInput = ref<HTMLInputElement | null>(null)
const csvInput = ref<HTMLInputElement | null>(null)
const confirmingReset = ref(false)

const stats = computed(() => [
  { label: 'contenders', value: state.players.length },
  { label: 'draws', value: state.draws.length },
  { label: 'assets', value: state.catalog.length },
  { label: 'retired', value: state.catalog.filter((u) => u.retired).length },
])

const openings = computed(() =>
  session.banners.value
    .filter((b) => opensBefore(b.id) > 1)
    .map((b) => `${b.name} opens before round ${opensBefore(b.id)}.`)
    .join(' '),
)

const outdated = computed(() => {
  const units = session.outdatedAssets.value
  if (!units.length) return ''
  // Naming an asset nobody has drawn would give it away, so those are only counted.
  const names = units.filter((u) => session.disclosure(u) !== 'hidden').map((u) => u.name)
  const shown = names.slice(0, 3)
  const rest = units.length - shown.length
  const list = [...shown, ...(rest ? [`${rest} ${names.length > 3 ? 'more' : 'not drawn yet'}`] : [])].join(', ')
  return `${units.length} ${units.length === 1 ? 'asset differs' : 'assets differ'} from the built-in roster: ${list}.`
})

const artStatus = computed(() => {
  if (art.phase.value === 'running') return 'Downloading. You can use the other screens while it runs.'
  if (art.phase.value === 'idle') {
    return 'Art normally loads as it appears. Download it all before you play and nothing turns up late. The built-in roster is about 65 MB, so use Wi-Fi.'
  }
  if (art.failed.value) return `${art.failed.value} of ${art.total.value} assets did not download. Check the connection and try again.`
  return `Downloaded for all ${art.total.value} assets. It stays in this browser until its cache is cleared.`
})

function downloadAllArt() {
  if (art.running.value) return
  sfx.select()
  void art.start(state.catalog)
}

function setRound(round: number) {
  sfx.select()
  session.setRound(round)
}

function toggleRoster() {
  sfx.scan(0.5)
  state.rosterKnown = !state.rosterKnown
}

function updateRoster() {
  const summary = session.useBundledCatalog()
  report.value = {
    tone: 'ok',
    title: 'Roster updated',
    lines: [
      `${summary.updated} updated, ${summary.added} added, ${summary.removed} removed, ${summary.retained} kept as retired because they were already drawn.`,
      'Draws, notes and losses are untouched.',
    ],
  }
}

function onPicked(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // Cleared so picking the same file twice still counts as a change.
  input.value = ''
  if (file) void openFile(file)
}

function exportNow() {
  downloadSession(state)
  report.value = { tone: 'ok', title: 'Session exported', lines: ['Keep the file safe. It restores everything.'] }
}

function doReset() {
  session.resetSession()
  confirmingReset.value = false
  report.value = {
    tone: 'ok',
    title: 'Session reset',
    lines: ['Back to round 1. Classes, draws, deaths, losses and notes cleared, and undrawn assets hidden. Contenders and assets kept.'],
  }
}
</script>

<template>
  <section class="page">
    <header class="page-head">
      <div>
        <h1 class="page-title">Session</h1>
        <p class="page-sub">
          Everything lives in this browser. Export writes one JSON file with the whole session; open
          it on any other phone or computer to see the same teams there. You can also drop a file
          anywhere on the page.
        </p>
      </div>
      <dl class="stats">
        <div v-for="s in stats" :key="s.label"><dd class="num">{{ s.value }}</dd><dt>{{ s.label }}</dt></div>
      </dl>
    </header>

    <div v-if="report" class="panel report" :class="report.tone" role="status">
      <div>
        <h2>{{ report.title }}</h2>
        <ul>
          <li v-for="(line, i) in report.lines" :key="i">{{ line }}</li>
        </ul>
      </div>
      <button class="btn btn-sm" type="button" @click="report = null">Dismiss</button>
    </div>

    <div class="panel round">
      <div>
        <h2 id="round">Next round</h2>
        <p>Move this on after each fight. It opens banners and raises the stakes on air. {{ openings }}</p>
      </div>
      <div class="rounds" role="group" aria-labelledby="round">
        <button
          v-for="n in ROUNDS"
          :key="n"
          type="button"
          class="num"
          :aria-pressed="state.round === n"
          :aria-label="`Round ${n}`"
          @click="setRound(n)"
        >
          {{ n }}
        </button>
      </div>
    </div>

    <div class="panel round">
      <div>
        <h2 id="roster">Undrawn assets</h2>
        <p>
          {{ state.rosterKnown
            ? 'Names and rarities are showing for every asset. Everything else waits until it is drawn.'
            : 'Silhouettes and question marks only. Nothing else shows until an asset is drawn.' }}
        </p>
      </div>
      <button class="btn" type="button" aria-describedby="roster" @click="toggleRoster">
        {{ state.rosterKnown ? 'Hide names and rarities' : 'Show names and rarities' }}
      </button>
    </div>

    <div class="panel round">
      <div>
        <h2 id="art">Art</h2>
        <p role="status">{{ artStatus }}</p>
      </div>
      <button class="btn num" type="button" aria-describedby="art" :aria-disabled="art.running.value" @click="downloadAllArt">
        {{ art.running.value ? `${art.finished.value} of ${art.total.value}` : art.phase.value === 'done' ? 'Download again' : 'Download all art' }}
      </button>
    </div>

    <AssignAsset @done="(title, line) => (report = { tone: 'ok', title, lines: [line] })" />

    <div class="cols">
      <div class="panel block">
        <h2>Save file</h2>
        <p>Share the export with your players so they can browse the teams on their own screens.</p>
        <div class="stack">
          <button class="btn btn-primary" type="button" @click="exportNow">Export session JSON</button>
          <button class="btn" type="button" @click="jsonInput?.click()">Import session JSON</button>
        </div>
        <input ref="jsonInput" class="sr-only" type="file" tabindex="-1" aria-label="Session file" accept="application/json,.json" @change="onPicked" />
      </div>

      <div class="panel block">
        <h2>Assets</h2>
        <p>
          Built from <code>data/characters.csv</code>. Load an updated copy to refresh stats
          mid-session. Nobody loses what they already drew.
        </p>
        <p v-if="outdated" class="outdated">{{ outdated }}</p>
        <div class="stack">
          <button v-if="outdated" class="btn" type="button" @click="updateRoster">Update to built-in roster</button>
          <button class="btn" type="button" @click="csvInput?.click()">Import characters CSV</button>
        </div>
        <input ref="csvInput" class="sr-only" type="file" tabindex="-1" aria-label="Characters file" accept="text/csv,.csv" @change="onPicked" />
      </div>

      <div class="panel block">
        <h2>Reset</h2>
        <p>Back to round 1: clears classes, deaths, notes and the whole ledger. Contender names and assets stay.</p>
        <div class="stack">
          <button v-if="!confirmingReset" class="btn btn-danger" type="button" @click="confirmingReset = true">Reset session</button>
          <template v-else>
            <button class="btn btn-danger" type="button" @click="doReset">Yes, reset it</button>
            <button class="btn" type="button" @click="confirmingReset = false">Cancel</button>
          </template>
        </div>
      </div>
    </div>

    <h2 class="sub">Banners</h2>
    <p class="hint">
      A draw is one die with a face per asset still on the banner, so there is nothing to weight and
      rarity never changes the odds. All you can set is the name.
    </p>
    <div class="cols">
      <div v-for="banner in state.settings.banners" :key="banner.id" class="panel block">
        <label>
          <span>Banner {{ banner.id }}</span>
          <input v-model="banner.name" type="text" maxlength="40" />
        </label>
        <PoolMeter :banner-id="banner.id" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-5);
}

.stats dd {
  font-size: 2.75rem;
  font-weight: 900;
  line-height: 0.9;
}

.stats dt {
  color: var(--text-dim);
}

.round {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-4) var(--sp-6);
  padding: var(--sp-5);
  margin-bottom: var(--sp-4);
}

.round > div:first-child {
  flex: 1 1 20rem;
}

.round h2 {
  margin-bottom: 0.4rem;
  font-size: 1.6rem;
}

.round p {
  max-width: 46rem;
  color: var(--text-dim);
  text-wrap: pretty;
}

.rounds {
  display: grid;
  flex: 0 1 22rem;
  grid-template-columns: repeat(5, 1fr);
  border: 1px solid var(--cyan);
}

.rounds button {
  min-height: 3.5rem;
  font-size: 1.6rem;
  font-weight: 800;
  text-align: center;
  color: var(--cyan);
}

.rounds button:hover {
  background: var(--plate-lit);
}

.rounds [aria-pressed='true'],
.rounds [aria-pressed='true']:hover {
  color: var(--void);
  background: var(--cyan);
}

.cols {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(19rem, 100%), 1fr));
  gap: var(--sp-4);
}

.block {
  display: grid;
  align-content: space-between;
  gap: var(--sp-4);
  padding: var(--sp-5);
}

.block h2 {
  font-size: 1.6rem;
}

.block > p,
.hint {
  color: var(--text-dim);
  text-wrap: pretty;
}

.block > .outdated {
  color: var(--warn);
}

code {
  font-family: var(--mono);
  font-size: 0.9em;
  color: var(--cyan);
}

label {
  display: grid;
  gap: 0.35rem;
  font-weight: 600;
  color: var(--cyan);
}

label input {
  font-family: var(--display);
  font-size: 1.25rem;
  font-weight: 700;
}

.sub {
  margin: var(--sp-6) 0 var(--sp-2);
  font-size: 1.9rem;
}

.hint {
  max-width: 46rem;
  margin-bottom: var(--sp-4);
}

.report {
  --tone: var(--ok);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--sp-4);
  padding: var(--sp-4) var(--sp-5);
  margin-bottom: var(--sp-4);
  border-color: var(--tone);
  border-left-width: 5px;
}

.report h2 {
  margin-bottom: 0.4rem;
  font-size: 1.25rem;
  color: var(--tone);
  overflow-wrap: anywhere;
}

.report.warn {
  --tone: var(--warn);
}

.report.error {
  --tone: var(--red-soft);
}
</style>
