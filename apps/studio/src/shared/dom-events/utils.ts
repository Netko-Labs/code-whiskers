import { OVERLAY } from './constants'
import type { ScrollTarget } from './types'

export function scrollIntoView(target: ScrollTarget, options?: ScrollIntoViewOptions) {
  target.current?.scrollIntoView(options)
}

/** Single-letter shortcuts never fire while the user is typing somewhere. */
export function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

/** Menus and dialogs read their own keys. */
export function isInOverlay(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(OVERLAY) !== null
}
