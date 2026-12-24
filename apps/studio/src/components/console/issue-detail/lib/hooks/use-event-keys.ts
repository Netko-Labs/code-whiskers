import { useCallback } from 'react'
import { usePageKeydown } from '../../../shared/page-keys'
import type { IssueEventState } from '../types'

/** o steps to the older event, n to the newer one. */
export function useEventKeys({ goOlder, goNewer }: IssueEventState): void {
  usePageKeydown(
    useCallback(
      (event) => {
        const step = { o: goOlder, n: goNewer }[event.key.toLowerCase()]
        if (!step) return
        event.preventDefault()
        step()
      },
      [goOlder, goNewer],
    ),
  )
}
