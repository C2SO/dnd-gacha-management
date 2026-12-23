<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * The bones of anything that takes over the screen: focus moves in and comes back, Tab stays
 * inside, Escape and the backdrop dismiss (`sticky` ignores the backdrop), and the page behind
 * holds still.
 */
const props = withDefaults(
  defineProps<{ label: string; z?: number; backdrop?: 'dim' | 'clear' | 'solid'; dismissable?: boolean; sticky?: boolean }>(),
  { z: 60, backdrop: 'dim', dismissable: true, sticky: false },
)
const emit = defineEmits<{ close: [] }>()

const root = ref<HTMLElement | null>(null)
let restore: Element | null = null

function focusables(): HTMLElement[] {
  return [...(root.value?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex="0"]') ?? [])]
    .filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null)
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.dismissable) {
    event.stopPropagation()
    emit('close')
  }
  if (event.key !== 'Tab') return
  const items = focusables()
  if (!items.length) return
  const edge = event.shiftKey ? items[0] : items[items.length - 1]
  const inside = root.value?.contains(document.activeElement)
  if (!inside || document.activeElement === edge || document.activeElement === root.value) {
    event.preventDefault()
    ;(event.shiftKey ? items[items.length - 1] : items[0]).focus()
  }
}

onMounted(() => {
  restore = document.activeElement
  document.body.classList.add('locked')
  root.value?.focus({ preventScroll: true })
})

onBeforeUnmount(() => {
  // Overlays stack, so only the last one out unlocks the page.
  if (document.querySelectorAll('[data-overlay]').length <= 1) document.body.classList.remove('locked')
  if (restore instanceof HTMLElement && restore.isConnected) restore.focus({ preventScroll: true })
})
</script>

<template>
  <Teleport to="body">
    <div
      ref="root"
      class="overlay"
      :class="backdrop"
      :style="{ zIndex: z }"
      data-overlay
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      :aria-label="label"
      @keydown="onKey"
      @click.self="dismissable && !sticky && emit('close')"
    >
      <slot />
    </div>
  </Teleport>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  overflow: auto;
  overscroll-behavior: contain;
  outline: none;
  animation: arrive 0.2s ease-out both;
}

.dim {
  display: grid;
  /* Definite tracks, so a dialog can say "no taller than the screen" and mean it. */
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  padding: var(--gutter);
  background: color-mix(in srgb, var(--void) 84%, transparent);
}

.solid {
  background: var(--void);
}

@keyframes arrive {
  from {
    opacity: 0;
  }
}
</style>
