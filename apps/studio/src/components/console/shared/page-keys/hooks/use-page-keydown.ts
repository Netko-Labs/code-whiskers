import { useCallback, useEffect, useRef, useState } from 'react'
import { isInOverlay, isTyping, type KeydownHandler, useDocumentKeydown } from '@/shared/dom-events'
import { GO_SEQUENCE_MS } from '../../../lib'
import { createJumpReader, isHeldAction } from '../utils'

/**
 * Single-key actions of the page on screen: never while typing, in a menu, or as half of a jump. The
 * listener stays put however often the handler changes: a jump re-renders the page while its second
 * key is still being delivered, and a listener replaced then would miss it.
 */
export function usePageKeydown(handler: KeydownHandler, enabled = true): void {
  const [jumpPartOf] = useState(() => createJumpReader(GO_SEQUENCE_MS))
  const latest = useRef(handler)
  useEffect(() => {
    latest.current = handler
  }, [handler])

  const onKey = useCallback(
    (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (isTyping(event.target) || isInOverlay(event.target) || jumpPartOf(event)) return
      if (isHeldAction(event)) return
      latest.current(event)
    },
    [jumpPartOf],
  )
  useDocumentKeydown(onKey, enabled)
}
