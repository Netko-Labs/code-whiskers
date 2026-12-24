import { type RefObject, useCallback } from 'react'
import { isInOverlay, isTyping, useDocumentKeydown } from '@/shared/dom-events'
import { ENTRY_KEYS, LIST_SELECTOR } from '../values'

/**
 * j or k from anywhere on the page goes into its first list or tree. With the focus in one already,
 * the rows have moved it by the time the key gets here. `enter` stays the same between renders.
 */
export function useListEntry(
  ref: RefObject<HTMLElement | null>,
  enter: (list: HTMLElement) => void,
  isEnabled = true,
): void {
  const onKey = useCallback(
    (event: KeyboardEvent) => {
      if (!ENTRY_KEYS.includes(event.key) || event.defaultPrevented) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (isTyping(event.target) || isInOverlay(event.target)) return
      if (!ref.current || ref.current !== document.querySelector(LIST_SELECTOR)) return
      event.preventDefault()
      enter(ref.current)
    },
    [ref, enter],
  )
  useDocumentKeydown(onKey, isEnabled)
}
