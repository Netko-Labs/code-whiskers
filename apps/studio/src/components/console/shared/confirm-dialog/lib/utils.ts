const FOCUSABLE_BY_SCRIPT = '[tabindex="-1"]'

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
