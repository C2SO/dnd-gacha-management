<script lang="ts">
/** Open overlays, bottom to top. Only the top one gets the keyboard. */
const stack: symbol[] = []
</script>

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
const self = Symbol()
let restore: Element | null = null

function focusables(): HTMLElement[] {
  return [...(root.value?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex="0"]') ?? [])]
    .filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null)
}

/**
 * Heard on the window, because focus can fall out of an overlay: clicking a button that then
 * disappears hands it to the body, and Escape still has to work from there.
 */
function onKey(event: KeyboardEvent) {
  if (stack[stack.length - 1] !== self) return
  if (event.key === 'Escape' && props.dismissable) {
    emit('close')
    return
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
  stack.push(self)
  addEventListener('keydown', onKey)
  root.value?.focus({ preventScroll: true })
})

onBeforeUnmount(() => {
  removeEventListener('keydown', onKey)
  stack.splice(stack.indexOf(self), 1)
  if (!stack.length) document.body.classList.remove('locked')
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
