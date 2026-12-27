import type { Unit } from '../types'
import { PORTRAIT_FOCUS, type Focus } from '../data/portraitFocus'

/** `sm` and `lg` are for crops; `figure` is for art shown whole. */
export type PortraitSize = 'sm' | 'lg' | 'figure'

/** Azur Lane's host only serves whitelisted thumbnail widths, and these are all on its list. */
const WIDTHS: Record<PortraitSize, number> = { sm: 400, lg: 800, figure: 800 }
/** Azur Lane art is mostly ship, so finding the person in it takes a deeper crop and more pixels. */
const SHIP_WIDTHS: Record<PortraitSize, number> = { sm: 600, lg: 1200, figure: 800 }

const SHIP_ART = /^(https:\/\/azurlane\.netojuu\.com\/images\/)(\w\/\w\w\/)([^/?]+)$/

/** Pasted links sometimes end in a stray slash, which hosts forgive and file names do not. */
const withoutTail = (url: string) => url.replace(/\/+$/, '')

/**
 * A right-sized version of a portrait. The originals run up to 4 MB each, which is a long time
 * to stare at an empty frame mid-reveal. Unknown hosts get the original URL untouched.
 */
export function portraitUrl(address: string, size: PortraitSize): string {
  const url = withoutTail(address)

  if (/^https:\/\/static\.wikia\.nocookie\.net\/[^?]+\.(png|webp|jpe?g)$/i.test(url)) {
    return `${url}/revision/latest/scale-to-width-down/${WIDTHS[size]}`
  }
  const ship = SHIP_ART.exec(url)
  if (ship) return `${ship[1]}thumb/${ship[2]}${ship[3]}/${SHIP_WIDTHS[size]}px-${ship[3]}`

  return url
}

/**
 * The widest a crop may blow its picture up, as a CSS length against the frame. A tiny face in a
 * huge scene would otherwise need more pixels than the thumbnail has.
 */
export function widestCrop(address: string, size: PortraitSize): string {
  if (SHIP_ART.test(withoutTail(address))) return size === 'sm' ? `max(485%, ${SHIP_WIDTHS.sm}px)` : '500%'
  return size === 'sm' ? '300%' : '420%'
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

/** Says whether the picture arrived. Never rejects: a dead link must not stall the show. */
function fetchArt(url: string): Promise<boolean> {
  if (warmed.has(url)) return Promise.resolve(true)
  return new Promise((resolve) => {
    const image = new Image()
    image.referrerPolicy = 'no-referrer'
    image.onload = () => {
      warmed.add(url)
      resolve(true)
    }
    image.onerror = () => resolve(false)
    image.src = url
  })
}

/** Fetches art ahead of a reveal. */
export async function preloadPortrait(unit: Unit, size: PortraitSize): Promise<void> {
  if (unit.imageUrl) await fetchArt(portraitUrl(unit.imageUrl, size))
}

/** Fetches an asset's art at every size the show uses, and says whether it can be shown. */
export async function downloadArt(unit: Unit): Promise<boolean> {
  if (!unit.imageUrl) return true
  const sizes = Object.keys(WIDTHS) as PortraitSize[]
  const urls = new Set(sizes.map((size) => portraitUrl(unit.imageUrl, size)))
  const arrived = await Promise.all([...urls].map(fetchArt))
  // A missing thumbnail falls back to the original on screen, so it does here too.
  return arrived.every(Boolean) || fetchArt(unit.imageUrl)
}
