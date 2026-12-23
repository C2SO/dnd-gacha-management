<script setup lang="ts">
import { computed } from 'vue'
import { useSession } from '../composables/useSession'

const { saveState, lastSavedAt, storageMode } = useSession()

const clock = computed(() =>
  lastSavedAt.value ? new Date(lastSavedAt.value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '',
)

const status = computed(() => {
  if (storageMode.value === 'memory') return { tone: 'warn', text: 'Not saving, export your session' }
  if (saveState.value === 'saving') return { tone: 'busy', text: 'Saving…' }
  if (saveState.value === 'saved') return { tone: 'ok', text: `Saved ${clock.value}` }
  return { tone: 'ok', text: 'Autosave on' }
})
</script>

<template>
  <span class="chip" :class="status.tone" role="status"><i aria-hidden="true"></i>{{ status.text }}</span>
</template>

<style scoped>
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.95rem;
  color: var(--text-dim);
  white-space: nowrap;
}

i {
  width: 0.55rem;
  height: 0.55rem;
  background: var(--ok);
}

.busy i {
  background: var(--cyan);
}

.warn {
  color: var(--warn);
}

.warn i {
  background: var(--warn);
}
</style>
