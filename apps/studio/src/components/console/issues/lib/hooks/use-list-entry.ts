import { useCallback, useRef } from 'react'
import { usePageKeydown } from '../../../shared/page-keys'
import { ISSUE_ID_ATTRIBUTE } from '../constants'

/**
 * j or k from anywhere goes back into the list, to where it was left: after a resolve that is the
 * issue that took the place of the one that is gone. Inside the list the rows move focus themselves.
 */
export function useListEntry(): void {
  const position = useRef(0)

  usePageKeydown(
    useCallback((event) => {
      const rows = [...document.querySelectorAll<HTMLElement>(`[${ISSUE_ID_ATTRIBUTE}]`)]
      const focused = rows.findIndex((row) => row.contains(document.activeElement))
      if (focused !== -1) position.current = focused
      else if (event.key === 'j' || event.key === 'k') {
        event.preventDefault()
        rows[Math.min(position.current, rows.length - 1)]?.focus()
      }
    }, []),
  )
}
