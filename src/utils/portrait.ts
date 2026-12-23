import type { Unit } from '../types'
import { PORTRAIT_FOCUS, type Focus } from '../data/portraitFocus'

export type PortraitSize = 'sm' | 'lg'

/** Azur Lane's host only serves whitelisted thumbnail widths; these two work on both hosts. */
const WIDTHS: Record<PortraitSize, number> = { sm: 400, lg: 800 }

/** Pasted links sometimes end in a stray slash, which hosts forgive and file names do not. */
const withoutTail = (url: string) => url.replace(/\/+$/, '')

/**
 * A right-sized version of a portrait. The originals run up to 4 MB each, which is a long time
 * to stare at an empty frame mid-reveal. Unknown hosts get the original URL untouched.
 */
export function portraitUrl(address: string, size: PortraitSize): string {
  const url = withoutTail(address)
  const width = WIDTHS[size]

  if (/^https:\/\/static\.wikia\.nocookie\.net\/[^?]+\.(png|webp|jpe?g)$/i.test(url)) {
    return `${url}/revision/latest/scale-to-width-down/${width}`
  }
  const wiki = /^(https:\/\/azurlane\.netojuu\.com\/images\/)(\w\/\w\w\/)([^/?]+)$/.exec(url)
  if (wiki) return `${wiki[1]}thumb/${wiki[2]}${wiki[3]}/${width}px-${wiki[3]}`

  return url
}

export function focusFor(unit: Unit): Focus | null {
  const file = withoutTail(unit.imageUrl).split('/').pop() ?? ''
  try {
    return PORTRAIT_FOCUS[decodeURIComponent(file)] ?? null
  } catch {
    return null
  }
}

/** Fate portraits are full paintings with a background; everything else is a cutout. */
export function isPainting(unit: Unit): boolean {
  return unit.game === 'Fate GO'
}

const warmed = new Set<string>()

/** Fetches art ahead of a reveal. Resolves on failure too: a dead link must not stall the show. */
export function preloadPortrait(unit: Unit, size: PortraitSize): Promise<void> {
  if (!unit.imageUrl) return Promise.resolve()
  const url = portraitUrl(unit.imageUrl, size)
  if (warmed.has(url)) return Promise.resolve()
  return new Promise((resolve) => {
    const image = new Image()
    image.referrerPolicy = 'no-referrer'
    image.onload = () => {
      warmed.add(url)
      resolve()
    }
    image.onerror = () => resolve()
    image.src = url
  })
}
