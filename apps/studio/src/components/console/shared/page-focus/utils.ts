import { isFocusAdrift, PAGE_GROUND } from '@/shared/dom-events'
import { PAGE_BODY_ID, PAGE_KEYS, SCROLL_KEYS } from './constants'

/** On the page's own scroller, so that the arrows and Space move it; else on what it stands in. */
export function focusPage(page = document.getElementById(PAGE_BODY_ID)): void {
  const scroller = page?.querySelector<HTMLElement>(`:scope > [${PAGE_GROUND}]`)
  const ground = scroller ?? page
  ground?.focus({ preventScroll: true })
}

/**
 * A page keeps the focus for its own keys only. Whatever another key opens gives the focus back to
 * the first button inside what had it, and to its own trigger when nothing had.
 */
export function letGoOfPage({ key, target }: Pick<KeyboardEvent, 'key' | 'target'>): void {
  if (!(target instanceof HTMLElement) || !target.hasAttribute(PAGE_GROUND)) return
  if (!PAGE_KEYS.includes(key)) target.blur()
}

/**
 * A page scrolls in a box of its own, where no key finds it while the focus is on nothing. Beside a
 * list or a menu, that is the half with what is open.
 */
export function focusPageToScroll({ key }: Pick<KeyboardEvent, 'key'>): void {
  if (!SCROLL_KEYS.includes(key) || !isFocusAdrift()) return
  const page = document.getElementById(PAGE_BODY_ID)
  page?.querySelector<HTMLElement>(`[${PAGE_GROUND}]`)?.focus({ preventScroll: true })
}
