/** Read live rather than once, so flipping the OS setting takes effect without a reload. */
export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
