import { isSilenced } from '@/shared/single-keys'
import {
  CONTROL,
  DOUBLE_CLICK_MS,
  DOUBLE_TAP_PX,
  FOCUSABLE_BY_SCRIPT,
  OVERLAY,
  PAGE_GROUND,
  PRESSES,
  TAKES_HOLD,
} from './constants'
import type { FocusState, HeldKey, KeydownHandler, PointerClick } from './types'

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

/** Tells of every key and pointer that goes down, until the function it returns is called. */
export function onPress(page: EventTarget, tell: () => void): () => void {
  const watch = new AbortController()
  const hear = (event: Event) => {
    // One that is still held went down before.
    if (!('repeat' in event && event.repeat)) tell()
  }
  for (const press of PRESSES) {
    // On the way down: a menu keeps its keys to itself.
    page.addEventListener(press, hear, { capture: true, signal: watch.signal })
  }
  return () => watch.abort()
}

/** Hears no letter or sign while single keys are off, so that no shortcut has to ask. */
export const unlessSilenced =
  (handler: KeydownHandler): KeydownHandler =>
  (event) => {
    if (!isSilenced(event)) handler(event)
  }

/** Single-letter shortcuts never fire while the user is typing somewhere. */
export function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

/**
 * Enter repeats while it is held, and presses what has the focus each time: a switch there and back,
 * or the button that a dialog it has just sent gives the focus back to. Only text takes every one.
 */
export function isHeldEnter({ key, repeat, target }: HeldKey): boolean {
  const { tagName } = (target ?? {}) as Partial<HTMLElement>
  return repeat && key === 'Enter' && tagName !== 'TEXTAREA'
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

const isDoubleClick = (first: PointerClick, second: PointerClick): boolean =>
  second.detail > 1 ||
  (second.timeStamp - first.timeStamp < DOUBLE_CLICK_MS &&
    Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY) < DOUBLE_TAP_PX)

/**
 * Tells the second half of a double click that would act on what the first half put in its place:
 * the next item, the row under a menu that has closed, Reopen where Resolve was.
 */
export function createStrayClickReader(elementAt: (x: number, y: number) => Element | null) {
  const heldAt = ({ clientX, clientY }: PointerClick) => {
    const control = elementAt(clientX, clientY)?.closest(CONTROL)
    return { control, words: control?.textContent }
  }
  let first: { click: PointerClick; held: ReturnType<typeof heldAt> } | null = null

  return (click: PointerClick): boolean => {
    // A key presses a button too, and counts nothing.
    if (click.detail === 0) return false
    if (first && isDoubleClick(first.click, click)) {
      const { control, words } = heldAt(first.click)
      if (control !== first.held.control || words !== first.held.words) return true
    }
    first = { click, held: heldAt(click) }
    return false
  }
}
