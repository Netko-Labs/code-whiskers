import { type KeyboardEvent, type RefObject, useCallback, useEffect } from 'react'
import { isTyping } from '@/shared/dom-events'
import { isSilenced } from '@/shared/single-keys'
import { isFocusIn, nextIndex, rowsIn, stopsIn, syncTabStops } from '../utils'
import { ROVING_KEYS, ROW_SELECTOR } from '../values'

/** ↑↓ / j k / Home End move focus between rows; Tab leaves the list from wherever you are. */
export function useRovingFocus(
  ref: RefObject<HTMLElement | null>,
): (event: KeyboardEvent<HTMLElement>) => void {
  useEffect(() => {
    if (ref.current) syncTabStops(rowsIn(ref.current))
  })

  return useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const move = ROVING_KEYS[event.key]
      const container = ref.current
      if (!move || !container || isTyping(event.target)) return
      if (event.metaKey || event.ctrlKey || event.altKey || isSilenced(event)) return
      // React hands over the keys of a row's open menu too, though it is drawn outside the list.
      if (!container.contains(event.target as Node)) return
      const stops = stopsIn(container)
      const target = stops[nextIndex(stops.findIndex(isFocusIn), move, stops.length)]
      if (!target) return
      event.preventDefault()
      target.focus()
      syncTabStops(rowsIn(container))
      const row = target.closest(ROW_SELECTOR) ?? target.querySelector(ROW_SELECTOR)
      row?.scrollIntoView({ block: 'nearest' })
    },
    [ref],
  )
}
