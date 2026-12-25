import { FOCUSABLE_BY_SCRIPT, OVERLAY } from './constants'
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

/** Where the focus can go once an element is gone: what is around it, nearest first. */
export function focusableAround(element: Element | null): HTMLElement[] {
  const places: HTMLElement[] = []
  let place = element?.closest<HTMLElement>(FOCUSABLE_BY_SCRIPT)
  while (place) {
    places.push(place)
    place = place.parentElement?.closest<HTMLElement>(FOCUSABLE_BY_SCRIPT)
  }
  return places
}

/** For a button whose answer moves the rows: the second half of a double click would act on another one. */
export const onFirstClick =
  <Click extends Pick<UIEvent, 'detail'>>(act: (click: Click) => void) =>
  (click: Click): void => {
    if (click.detail < 2) act(click)
  }
