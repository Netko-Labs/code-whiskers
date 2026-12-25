import { FOCUSABLE_BY_SCRIPT, OVERLAY, PAGE_GROUND, TAKES_HOLD } from './constants'
import type { FocusState } from './types'

/** The least that brings the item into the box, on one axis. */
const shiftOf = (box: [number, number], item: [number, number]): number =>
  item[0] < box[0] ? item[0] - box[0] : Math.max(0, item[1] - box[1])

/** Moves this scroller alone; the browser's own `scrollIntoView` takes every one around it along. */
export function revealIn(scroller: HTMLElement, item: HTMLElement): void {
  const box = scroller.getBoundingClientRect()
  const own = item.getBoundingClientRect()
  scroller.scrollBy({
    left: shiftOf([box.left, box.right], [own.left, own.right]),
    top: shiftOf([box.top, box.bottom], [own.top, own.bottom]),
  })
}

/**
 * Shows something now and each time `parts` grow: what arrives late would push it out again. Ends
 * when somebody takes hold of the scroller, or with the function it returns.
 */
export function showWhileGrowing(
  scroller: HTMLElement,
  parts: Iterable<Element>,
  show: () => void,
): () => void {
  // An observer also reports the size it starts with, so the first show is one of these.
  const growth = new ResizeObserver(show)
  const hold = new AbortController()
  const letGo = () => {
    growth.disconnect()
    hold.abort()
  }
  for (const part of parts) growth.observe(part)
  for (const event of TAKES_HOLD) {
    scroller.addEventListener(event, letGo, { passive: true, signal: hold.signal })
  }
  return letGo
}

/** `revealIn` for a list that still grows. */
export function keepRevealed(
  scroller: HTMLElement,
  list: HTMLElement,
  find: () => HTMLElement | null,
): () => void {
  return showWhileGrowing(scroller, [list], () => {
    const item = find()
    if (item) revealIn(scroller, item)
  })
}

/** Single-letter shortcuts never fire while the user is typing somewhere. */
export function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

/** The focus is on nothing a person put it on: what had it has gone, or the page itself holds it. */
export function isFocusAdrift({ activeElement, body }: FocusState = document): boolean {
  return !activeElement || activeElement === body || activeElement.hasAttribute(PAGE_GROUND)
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
