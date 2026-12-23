import type { Directive } from 'vue'

/**
 * `v-fit` shrinks an element's font until its text fits the width it was given, starting from
 * whatever size the stylesheet asks for. Asset and banner names run from "Lan" to "Matikane
 * Tannhauser", and banner names are typed by hand, so no fixed display size survives contact.
 */
const observers = new WeakMap<HTMLElement, ResizeObserver>()

function fit(el: HTMLElement) {
  el.style.fontSize = ''
  const available = el.clientWidth
  if (!available || el.scrollWidth <= available) return
  const size = parseFloat(getComputedStyle(el).fontSize)
  el.style.fontSize = `${Math.max(12, Math.floor((size * available) / el.scrollWidth))}px`
}

export const vFit: Directive<HTMLElement> = {
  mounted(el) {
    let width = 0
    const observer = new ResizeObserver(() => {
      // Changing the font can change the height; only a new width calls for a new fit.
      if (el.clientWidth === width) return
      width = el.clientWidth
      fit(el)
    })
    observer.observe(el)
    observers.set(el, observer)
    fit(el)
    document.fonts?.ready.then(() => fit(el))
  },
  updated: fit,
  beforeUnmount(el) {
    observers.get(el)?.disconnect()
  },
}
