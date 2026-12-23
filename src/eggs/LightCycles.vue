<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { sfx } from '../audio/sfx'
import OverlayShell from '../components/OverlayShell.vue'

/** You touched the red trail, so now you have to race it. Arrows, WASD or swipe. */
const emit = defineEmits<{ close: [] }>()

const COLS = 64
const ROWS = 40
const TICK_MS = 62
type Dir = readonly [number, number]
interface Bike {
  x: number
  y: number
  dir: Dir
  color: string
}

const DIRS: Record<string, Dir> = {
  ArrowUp: [0, -1], w: [0, -1],
  ArrowDown: [0, 1], s: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0],
  ArrowRight: [1, 0], d: [1, 0],
}

const canvas = ref<HTMLCanvasElement | null>(null)
const state = ref<'ready' | 'racing' | 'won' | 'lost'>('ready')
const score = ref({ you: 0, it: 0 })
const taunt = ref('')

let grid = new Uint8Array(COLS * ROWS)
let you: Bike
let it: Bike
let pending: Dir | null = null
let timer: ReturnType<typeof setInterval> | undefined

const TAUNTS = {
  won: ['Fine. Best of three.', 'It let you have that one. It says.', 'The trail is going to remember this.'],
  lost: ['Derezzed. The crowd loved it.', 'The floor wins again.', 'You turned into it. On purpose, we assume.'],
}

const at = (x: number, y: number) => (x < 0 || y < 0 || x >= COLS || y >= ROWS ? 1 : grid[y * COLS + x])

function reset() {
  grid = new Uint8Array(COLS * ROWS)
  you = { x: 12, y: ROWS / 2, dir: [1, 0], color: '#5fe3ff' }
  it = { x: COLS - 13, y: ROWS / 2, dir: [-1, 0], color: '#ff2b4a' }
  pending = null
  grid[you.y * COLS + you.x] = 1
  grid[it.y * COLS + it.x] = 2
  draw()
}

function start() {
  reset()
  state.value = 'racing'
  sfx.select()
  clearInterval(timer)
  timer = setInterval(tick, TICK_MS)
}

/** How much open floor a move leads to, capped so it plays well but not perfectly. */
function room(x: number, y: number, cap = 260): number {
  if (at(x, y)) return 0
  const seen = new Set([y * COLS + x])
  const queue = [[x, y]]
  for (let i = 0; i < queue.length && seen.size < cap; i++) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [nx, ny] = [queue[i][0] + dx, queue[i][1] + dy]
      const key = ny * COLS + nx
      if (!at(nx, ny) && !seen.has(key)) {
        seen.add(key)
        queue.push([nx, ny])
      }
    }
  }
  return seen.size
}

function think() {
  const [dx, dy] = it.dir
  const options: Dir[] = [[dx, dy], [dy, dx], [-dy, -dx]]
  const scored = options.map((dir, i) => {
    const space = room(it.x + dir[0], it.y + dir[1])
    const chase = -Math.hypot(it.x + dir[0] * 4 - (you.x + you.dir[0] * 6), it.y + dir[1] * 4 - (you.y + you.dir[1] * 6))
    return { dir, value: space ? space * 2 + chase + (i === 0 ? 5 : 0) + Math.random() * 5 : -1e6 }
  })
  const best = scored.reduce((a, b) => (b.value > a.value ? b : a)).dir
  it.dir = best
}

function tick() {
  if (pending && (pending[0] !== -you.dir[0] || pending[1] !== -you.dir[1])) {
    if (pending[0] !== you.dir[0] || pending[1] !== you.dir[1]) sfx.turn()
    you.dir = pending
  }
  pending = null
  think()

  const next = [you, it].map((bike) => ({ x: bike.x + bike.dir[0], y: bike.y + bike.dir[1] }))
  const headOn = next[0].x === next[1].x && next[0].y === next[1].y
  const youCrash = !!at(next[0].x, next[0].y) || headOn
  const itCrash = !!at(next[1].x, next[1].y) || headOn
  if (youCrash || itCrash) return finish(!youCrash)

  ;[you, it].forEach((bike, i) => {
    Object.assign(bike, next[i])
    grid[bike.y * COLS + bike.x] = i + 1
  })
  draw()
}

function finish(won: boolean) {
  clearInterval(timer)
  state.value = won ? 'won' : 'lost'
  if (won) score.value.you++
  else score.value.it++
  const lines = TAUNTS[state.value]
  taunt.value = lines[(score.value.you + score.value.it - 1) % lines.length]
  if (won) sfx.synergy()
  else sfx.crash()
  draw()
}

function draw() {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx || !canvas.value) return
  const cell = canvas.value.width / COLS
  ctx.shadowBlur = 0
  ctx.fillStyle = '#02050e'
  ctx.fillRect(0, 0, canvas.value.width, canvas.value.height)
  ctx.strokeStyle = 'rgba(31, 139, 255, 0.2)'
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let x = 0; x <= COLS; x += 4) ctx.rect(x * cell, 0, 0, ROWS * cell)
  for (let y = 0; y <= ROWS; y += 4) ctx.rect(0, y * cell, COLS * cell, 0)
  ctx.stroke()
  const colors = ['', you.color, it.color]
  for (const owner of [1, 2]) {
    ctx.fillStyle = colors[owner]
    ctx.shadowColor = colors[owner]
    ctx.shadowBlur = cell * 0.9
    ctx.beginPath()
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] === owner) ctx.rect((i % COLS) * cell + 1, Math.floor(i / COLS) * cell + 1, cell - 2, cell - 2)
    }
    ctx.fill()
  }
  ctx.fillStyle = '#ffffff'
  for (const bike of [you, it]) ctx.fillRect(bike.x * cell - 1, bike.y * cell - 1, cell + 2, cell + 2)
}

function onKey(event: KeyboardEvent) {
  const dir = DIRS[event.key] ?? DIRS[event.key.toLowerCase()]
  if (dir) {
    event.preventDefault()
    if (state.value === 'racing') pending = dir
  } else if ((event.key === ' ' || event.key === 'Enter') && state.value !== 'racing' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault()
    start()
  }
}

let touch: { x: number; y: number } | null = null
function onTouch(event: PointerEvent) {
  if (event.type === 'pointerdown') touch = { x: event.clientX, y: event.clientY }
  else if (touch) {
    const [dx, dy] = [event.clientX - touch.x, event.clientY - touch.y]
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return
    pending = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]
    touch = { x: event.clientX, y: event.clientY }
  }
}

onMounted(() => {
  if (canvas.value) {
    canvas.value.width = COLS * 16
    canvas.value.height = ROWS * 16
  }
  addEventListener('keydown', onKey)
  reset()
})
onBeforeUnmount(() => {
  clearInterval(timer)
  removeEventListener('keydown', onKey)
})
</script>

<template>
  <OverlayShell label="Light cycles" :z="95" sticky @close="emit('close')">
    <div class="game">
      <header>
        <h2>You <b class="num you">{{ score.you }}</b> <b class="num it">{{ score.it }}</b> It</h2>
        <button class="btn btn-sm" type="button" @click="emit('close')">Leave the grid</button>
      </header>
      <div class="board">
        <canvas ref="canvas" @pointerdown="onTouch" @pointermove="onTouch"></canvas>
        <div v-if="state !== 'racing'" class="panel-over">
          <p class="big">{{ state === 'ready' ? 'Light cycles' : state === 'won' ? 'You win' : 'Derezzed' }}</p>
          <p>{{ state === 'ready' ? 'You touched the red one. Arrow keys, WASD or swipe. Don’t hit anything.' : taunt }}</p>
          <button class="btn btn-primary" type="button" @click="start">{{ state === 'ready' ? 'Race it' : 'Again' }}</button>
        </div>
      </div>
    </div>
  </OverlayShell>
</template>

<style scoped>
.game {
  width: min(68rem, 100%, calc((100vh - 9rem) * 1.6));
}

header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--sp-3);
}

h2 {
  font-size: 1.8rem;
}

.you {
  margin: 0 0.4rem;
  color: var(--cyan);
}

.it {
  margin-right: 0.4rem;
  color: var(--red);
}

.board {
  position: relative;
}

canvas {
  display: block;
  width: 100%;
  border: 2px solid var(--cyan);
  box-shadow: 0 0 60px -8px var(--blue);
  touch-action: none;
}

.panel-over {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: var(--sp-3);
  padding: var(--sp-4);
  text-align: center;
  background: rgba(2, 5, 14, 0.76);
}

.big {
  font-family: var(--display);
  font-size: clamp(2.4rem, 8vw, 5.5rem);
  font-weight: 900;
  line-height: 0.95;
}
</style>
