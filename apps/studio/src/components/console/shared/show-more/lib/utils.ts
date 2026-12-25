const STOPS = 'a[href], button'

/** How many entries to show at first. A button that hides only one takes the room it would. */
export function firstShown(total: number, limit: number): number {
  return total <= limit + 1 ? total : limit
}

/**
 * The button goes with what it hid, so the keyboard goes on with the first entry in its place. No
 * scrolling: that place was in view.
 */
export function showAndGoOn(page: ParentNode, show: () => void): void {
  const known = new Set(page.querySelectorAll(STOPS))
  show()
  const stops = [...page.querySelectorAll<HTMLElement>(STOPS)]
  stops.find((stop) => !known.has(stop))?.focus({ preventScroll: true })
}
