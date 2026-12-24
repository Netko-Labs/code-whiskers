import { useCallback } from 'react'
import { usePageKeydown } from '../../../shared/page-keys'
import type { DetailActions } from '../types'

/** e marks the item done, s snoozes it — the two buttons at the top of the detail. */
export function useDetailShortcuts(actions: DetailActions): void {
  usePageKeydown(
    useCallback(
      (event) => {
        if (event.key === 'e') actions.done()
        else if (event.key === 's') actions.snooze()
        else return
        event.preventDefault()
      },
      [actions],
    ),
  )
}
