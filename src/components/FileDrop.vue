<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useImport } from '../composables/useImport'
import { useSession } from '../composables/useSession'
import OverlayShell from './OverlayShell.vue'

/** Drop a save or a CSV anywhere, and a confirmation before it can overwrite recorded draws. */
const { pending, confirmPending, openFile } = useImport()
const { state } = useSession()

const hovering = ref(false)
// dragenter and dragleave fire for every child crossed, so count them instead of trusting one.
let depth = 0
const hasFiles = (event: DragEvent) => !!event.dataTransfer?.types.includes('Files')

function onEnter(event: DragEvent) {
  if (!hasFiles(event)) return
  depth++
  hovering.value = true
}
function onLeave(event: DragEvent) {
  if (!hasFiles(event)) return
  depth = Math.max(0, depth - 1)
  if (!depth) hovering.value = false
}
function onOver(event: DragEvent) {
  if (hasFiles(event)) event.preventDefault()
}
function onDrop(event: DragEvent) {
  if (!hasFiles(event)) return
  event.preventDefault()
  depth = 0
  hovering.value = false
  const file = event.dataTransfer?.files[0]
  if (file) void openFile(file)
}

onMounted(() => {
  addEventListener('dragenter', onEnter)
  addEventListener('dragleave', onLeave)
  addEventListener('dragover', onOver)
  addEventListener('drop', onDrop)
})
onBeforeUnmount(() => {
  removeEventListener('dragenter', onEnter)
  removeEventListener('dragleave', onLeave)
  removeEventListener('dragover', onOver)
  removeEventListener('drop', onDrop)
})
</script>

<template>
  <div v-if="hovering" class="drop"><p>Drop to load</p></div>

  <OverlayShell v-if="pending" label="Replace this session?" :z="90" @close="pending = null">
    <div class="ask panel">
      <h2>Replace this session?</h2>
      <p>
        {{ pending.file }} has {{ pending.session.draws.length }} draws. Loading it replaces the
        {{ state.draws.length }} draws recorded in this browser. Export first if you want to keep them.
      </p>
      <div class="stack">
        <button class="btn btn-primary" type="button" @click="confirmPending">Replace it</button>
        <button class="btn" type="button" @click="pending = null">Keep mine</button>
      </div>
    </div>
  </OverlayShell>
</template>

<style scoped>
.drop {
  position: fixed;
  inset: 0;
  z-index: 150;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--void) 82%, transparent);
  outline: 4px dashed var(--cyan);
  outline-offset: -1.5rem;
  pointer-events: none;
}

.drop p {
  font-family: var(--display);
  font-size: clamp(3rem, 10vw, 8rem);
  font-weight: 900;
}

.ask {
  width: min(34rem, 100%);
  padding: var(--sp-6);
  background: var(--plate-solid);
  border-color: var(--yellow);
}

.ask h2 {
  font-size: 2rem;
}

.ask p {
  margin: var(--sp-4) 0 var(--sp-5);
  color: var(--text-dim);
  overflow-wrap: anywhere;
}
</style>
