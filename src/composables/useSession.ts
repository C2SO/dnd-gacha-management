import { computed, reactive, ref, watch } from 'vue'
import type { Disclosure, Draw, Player, SessionFile, Unit } from '../types'
import {
  bannerFallback,
  buildDefaultSession,
  BUNDLED_CATALOG,
  createPlayer,
  currentBannerName,
  MAX_PLAYERS,
  opensBefore,
  ROUNDS,
  withCurrentArt,
} from '../data/defaults'
import { availableByRarity, availableClasses, drawClassFrom, summonMany } from '../utils/drawEngine'

const STORAGE_KEY = 'dnd-gacha-session-v1'
const SAVE_DEBOUNCE_MS = 250

export type StorageMode = 'local' | 'memory'
export type SaveState = 'clean' | 'saving' | 'saved' | 'unavailable'

const state = reactive<SessionFile>(buildDefaultSession())
const storageMode = ref<StorageMode>('memory')
const saveState = ref<SaveState>('clean')
const lastSavedAt = ref<string | null>(null)

function canUseLocalStorage(): boolean {
  try {
    const probe = `${STORAGE_KEY}-probe`
    localStorage.setItem(probe, '1')
    localStorage.removeItem(probe)
    return true
  } catch {
    return false
  }
}

/** Shallow shape check — enough to reject unrelated JSON without rejecting hand-edited saves. */
export function looksLikeSession(value: unknown): value is SessionFile {
  const candidate = value as Partial<SessionFile> | null
  return (
    !!candidate &&
    typeof candidate === 'object' &&
    Array.isArray(candidate.players) &&
    Array.isArray(candidate.draws) &&
    !!candidate.settings &&
    Array.isArray(candidate.settings.banners)
  )
}

function assign(next: SessionFile) {
  state.format = next.format
  state.version = next.version
  state.savedAt = next.savedAt
  state.settings = next.settings
  state.catalog = next.catalog
  state.players = next.players
  state.draws = next.draws
  state.dealtClasses = next.dealtClasses
  state.round = next.round
  state.rosterKnown = next.rosterKnown
}

let saveTimer: ReturnType<typeof setTimeout> | undefined

function persist() {
  if (storageMode.value !== 'local') return
  clearTimeout(saveTimer)
  saveState.value = 'saving'
  saveTimer = setTimeout(() => {
    try {
      state.savedAt = new Date().toISOString()
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      lastSavedAt.value = state.savedAt
      saveState.value = 'saved'
    } catch {
      // Most likely a full quota. Downgrade rather than losing the session to a thrown error.
      storageMode.value = 'memory'
      saveState.value = 'unavailable'
    }
  }, SAVE_DEBOUNCE_MS)
}

let booted = false

function boot() {
  if (booted) return
  booted = true

  if (!canUseLocalStorage()) {
    storageMode.value = 'memory'
    saveState.value = 'unavailable'
  } else {
    storageMode.value = 'local'
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed: unknown = JSON.parse(raw)
        if (looksLikeSession(parsed)) {
          assign(migrate(parsed))
          lastSavedAt.value = state.savedAt
          saveState.value = 'saved'
        }
      }
    } catch {
      // A corrupt autosave should never brick the app; fall back to the fresh session.
      saveState.value = 'clean'
    }
  }

  watch(state, persist, { deep: true })
}

function clampRound(round: unknown): number {
  return Math.min(ROUNDS, Math.max(1, Math.floor(Number(round)) || 1))
}

/** Fills in anything an older or hand-written save left out. */
export function migrate(input: SessionFile): SessionFile {
  const base = buildDefaultSession()
  return {
    format: base.format,
    version: base.version,
    savedAt: input.savedAt ?? base.savedAt,
    settings: {
      classes: input.settings?.classes?.length ? input.settings.classes : base.settings.classes,
      // Strip any leftover v1 rarity thresholds; banners now carry nothing but a name.
      banners: (input.settings?.banners?.length ? input.settings.banners : base.settings.banners).map(
        (b) => ({ id: b.id, name: currentBannerName(b) }),
      ),
    },
    catalog: input.catalog?.length ? input.catalog.map(withCurrentArt) : base.catalog,
    players: (input.players ?? []).map((p) => ({
      id: p.id ?? createPlayer(p.name ?? 'Contender').id,
      name: p.name ?? 'Contender',
      className: p.className ?? null,
      ...(p.fallen ? { fallen: true } : {}),
      ...(p.note ? { note: p.note } : {}),
    })),
    // v1 draws carried `tier`/`shiftedFrom` from the old weighted d100 and no `poolSize`;
    // rarity now comes from the catalog, and a missing pool size just reads as unknown.
    draws: (input.draws ?? []).map((d, i) => ({
      seq: d.seq ?? i + 1,
      unitId: d.unitId,
      playerId: d.playerId,
      bannerId: d.bannerId,
      roll: d.roll ?? 0,
      poolSize: d.poolSize ?? 0,
      at: d.at ?? new Date().toISOString(),
      ...(d.lost ? { lost: clampRound(d.lost) } : {}),
      ...(d.note ? { note: d.note } : {}),
    })),
    // Pre-v3 saves have no dealt pile: everything currently held counts as dealt, and classes
    // redrawn away under the old reshuffle rules are (correctly) back in the deck.
    dealtClasses:
      input.dealtClasses ??
      (input.players ?? []).map((p) => p.className).filter((c): c is string => !!c),
    round: clampRound(input.round),
    rosterKnown: !!input.rosterKnown,
  }
}

export function useSession() {
  boot()

  const unitById = computed(() => new Map(state.catalog.map((u) => [u.id, u])))
  const playerById = computed(() => new Map(state.players.map((p) => [p.id, p])))
  /** An asset is drawn at most once, so its draw is also where its fate is written down. */
  const drawByUnit = computed(() => new Map(state.draws.map((d) => [d.unitId, d])))
  const takenUnitIds = computed(() => new Set(drawByUnit.value.keys()))

  const drawnUnits = computed(() => state.draws.flatMap((d) => unitById.value.get(d.unitId) ?? []))
  const everythingDrawn = computed(() => state.draws.length > 0 && state.catalog.every((u) => u.retired || takenUnitIds.value.has(u.id)))

  /** Banners from settings, plus any banner the catalog references but settings omits. */
  const banners = computed(() => {
    const known = new Map(state.settings.banners.map((b) => [b.id, b]))
    for (const unit of state.catalog) {
      if (!known.has(unit.bannerId)) known.set(unit.bannerId, bannerFallback(unit.bannerId))
    }
    return [...known.values()].sort((a, b) => a.id - b.id)
  })

  const remainingClasses = computed(() => availableClasses(state.settings.classes, state.dealtClasses))

  const claimedBy = computed(() => {
    const map = new Map<number, Player>()
    for (const draw of state.draws) {
      const player = playerById.value.get(draw.playerId)
      if (player) map.set(draw.unitId, player)
    }
    return map
  })

  const drawsByPlayer = computed(() => {
    const map = new Map<string, Draw[]>(state.players.map((p) => [p.id, []]))
    for (const draw of state.draws) {
      map.get(draw.playerId)?.push(draw)
    }
    return map
  })

  function stockFor(bannerId: number) {
    return availableByRarity(state.catalog, bannerId, takenUnitIds.value)
  }

  function remainingOn(bannerId: number): number {
    const stock = stockFor(bannerId)
    return stock[3] + stock[4] + stock[5]
  }

  function disclosure(unit: Unit): Disclosure {
    if (takenUnitIds.value.has(unit.id)) return 'full'
    return state.rosterKnown ? 'listed' : 'hidden'
  }

  function isOpen(bannerId: number): boolean {
    return state.round >= opensBefore(bannerId)
  }

  function setRound(round: number) {
    state.round = clampRound(round)
  }

  function addPlayer(): Player | null {
    if (state.players.length >= MAX_PLAYERS) return null
    const player = createPlayer(`Contender ${state.players.length + 1}`)
    state.players.push(player)
    return player
  }

  /**
   * Removing a player who has already summoned would orphan their draws — and those units are
   * out of the pool for good — so that is blocked rather than silently discarding history.
   */
  function canRemovePlayer(playerId: string): boolean {
    if (state.players.length <= 1) return false
    return !state.draws.some((d) => d.playerId === playerId)
  }

  function removePlayer(playerId: string): boolean {
    if (!canRemovePlayer(playerId)) return false
    state.players = state.players.filter((p) => p.id !== playerId)
    return true
  }

  function renamePlayer(playerId: string, name: string) {
    const player = playerById.value.get(playerId)
    if (player) player.name = name
  }

  function toggleFallen(playerId: string) {
    const player = playerById.value.get(playerId)
    if (!player) return
    if (player.fallen) delete player.fallen
    else player.fallen = true
  }

  /** Losing an asset never frees it: the draw stands, so it stays off its banner for good. */
  function toggleLost(draw: Draw) {
    if (draw.lost) delete draw.lost
    else draw.lost = state.round
  }

  function setNote(target: Player | Draw, note: string) {
    if (note.trim()) target.note = note
    else delete target.note
  }

  /**
   * Deals the next class off the deck. A contender who already holds one does not put it back
   * when redrawing — that class stays spent — so across the table a class is only ever dealt
   * once, exactly like a summoned asset.
   */
  function drawClass(playerId: string): string | null {
    const player = playerById.value.get(playerId)
    if (!player) return null

    const drawn = drawClassFrom(remainingClasses.value)
    if (!drawn) return null

    state.dealtClasses.push(drawn)
    player.className = drawn
    return drawn
  }

  /**
   * Puts a class on a contender by hand, or takes it away with `null`. This is the DM fixing
   * something, not a redraw, so nothing burns: what they held goes back in the deck.
   * A burned class can be handed out again this way, but never one that somebody else is holding.
   */
  function setClass(playerId: string, className: string | null): boolean {
    const player = playerById.value.get(playerId)
    if (!player || player.className === className) return false
    if (className && (!state.settings.classes.includes(className) || state.players.some((p) => p.className === className))) return false

    state.dealtClasses = state.dealtClasses.filter((c) => c !== className && c !== player.className)
    if (className) state.dealtClasses.push(className)
    player.className = className
    return true
  }

  /** Takes a class nobody holds out of the deck, or puts a burned one back. */
  function toggleBurned(className: string) {
    if (state.players.some((p) => p.className === className)) return
    if (state.dealtClasses.includes(className)) state.dealtClasses = state.dealtClasses.filter((c) => c !== className)
    else state.dealtClasses.push(className)
  }

  function drawAllUnassignedClasses(): { playerId: string; className: string }[] {
    const assigned: { playerId: string; className: string }[] = []
    for (const player of state.players) {
      if (player.className) continue
      const drawn = drawClass(player.id)
      if (!drawn) break
      assigned.push({ playerId: player.id, className: drawn })
    }
    return assigned
  }

  /** Shuffles the deck back together: every class becomes dealable again. */
  function clearClasses() {
    for (const player of state.players) player.className = null
    state.dealtClasses = []
  }

  const lastSeq = () => state.draws.reduce((max, d) => Math.max(max, d.seq), 0)

  /**
   * Hands an asset to a contender without a roll, whatever round its banner opens in. One that is
   * already held changes hands and keeps its notes and losses.
   */
  function assignAsset(unitId: number, playerId: string): boolean {
    const unit = unitById.value.get(unitId)
    if (!unit || !playerById.value.has(playerId)) return false
    const draw = drawByUnit.value.get(unitId)
    if (draw) draw.playerId = playerId
    else {
      state.draws.push({ seq: lastSeq() + 1, unitId, playerId, bannerId: unit.bannerId, roll: 0, poolSize: 0, at: new Date().toISOString() })
    }
    return true
  }

  /** Strikes a draw from the record, which puts the asset back on its banner. */
  function releaseAsset(unitId: number) {
    state.draws = state.draws.filter((d) => d.unitId !== unitId)
  }

  function summon(playerId: string, bannerId: number, count: number) {
    const banner = banners.value.find((b) => b.id === bannerId)
    if (!banner || !isOpen(bannerId) || !playerById.value.has(playerId)) {
      return { results: [], exhausted: true, draws: [] as Draw[] }
    }

    const outcome = summonMany(state.catalog, banner.id, takenUnitIds.value, count)
    const at = new Date().toISOString()
    let seq = lastSeq()

    const draws: Draw[] = outcome.results.map((result) => ({
      seq: ++seq,
      unitId: result.unit.id,
      playerId,
      bannerId,
      roll: result.roll,
      poolSize: result.poolSize,
      at,
    }))

    state.draws.push(...draws)
    return { ...outcome, draws }
  }

  /**
   * Swaps in a freshly parsed catalog while protecting recorded history: stats are updated in
   * place, new units join the pool, and a dropped unit someone already summoned is retired
   * rather than deleted so its draw never dangles.
   */
  function applyCatalog(incoming: Unit[]) {
    const currentById = new Map(state.catalog.map((u) => [u.id, u]))
    const incomingIds = new Set(incoming.map((u) => u.id))
    const taken = takenUnitIds.value

    const merged: Unit[] = incoming.map((unit) => {
      const existing = currentById.get(unit.id)
      // A unit that reappears in the CSV is summonable again, so `retired` is not carried over.
      return existing ? { ...existing, ...unit, retired: false } : unit
    })

    const retained = state.catalog.filter((u) => !incomingIds.has(u.id) && taken.has(u.id))
    for (const unit of retained) merged.push({ ...unit, retired: true })

    const summary = {
      updated: incoming.filter((u) => currentById.has(u.id)).length,
      added: incoming.filter((u) => !currentById.has(u.id)).length,
      removed: state.catalog.filter((u) => !incomingIds.has(u.id) && !taken.has(u.id)).length,
      retained: retained.length,
    }

    state.catalog = merged.sort((a, b) => a.id - b.id)
    return summary
  }

  /**
   * The assets that no longer match the roster this build shipped with. A save carries
   * its own copy of the catalog, so a fix to the CSV shows up here instead of changing stats in
   * the middle of a fight.
   */
  const outdatedAssets = computed(() => {
    const current = new Map(state.catalog.filter((u) => !u.retired).map((u) => [u.id, u]))
    const outdated: Unit[] = []
    for (const unit of BUNDLED_CATALOG) {
      const mine = current.get(unit.id)
      const keys = Object.keys(unit) as (keyof Unit)[]
      if (!mine || keys.some((key) => JSON.stringify(mine[key]) !== JSON.stringify(unit[key]))) outdated.push(unit)
      current.delete(unit.id)
    }
    return [...outdated, ...current.values()]
  })

  function useBundledCatalog() {
    return applyCatalog(BUNDLED_CATALOG.map((u) => ({ ...u })))
  }

  function replaceSession(next: SessionFile) {
    assign(migrate(next))
  }

  /** Back to round 1 with nothing on the record. Contender names and the catalog stay. */
  function resetSession() {
    clearClasses()
    for (const player of state.players) {
      delete player.fallen
      delete player.note
    }
    state.draws = []
    state.round = 1
    state.rosterKnown = false
  }

  return {
    state,
    storageMode,
    saveState,
    lastSavedAt,
    unitById,
    playerById,
    drawByUnit,
    drawnUnits,
    everythingDrawn,
    takenUnitIds,
    claimedBy,
    banners,
    remainingClasses,
    drawsByPlayer,
    stockFor,
    remainingOn,
    disclosure,
    isOpen,
    setRound,
    addPlayer,
    canRemovePlayer,
    removePlayer,
    renamePlayer,
    toggleFallen,
    toggleLost,
    setNote,
    drawClass,
    setClass,
    toggleBurned,
    drawAllUnassignedClasses,
    clearClasses,
    summon,
    assignAsset,
    releaseAsset,
    applyCatalog,
    outdatedAssets,
    useBundledCatalog,
    replaceSession,
    resetSession,
  }
}
