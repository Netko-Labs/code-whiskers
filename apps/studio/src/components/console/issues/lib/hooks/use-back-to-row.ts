import { useEffect } from 'react'
import { useFocusAround } from '@/shared/dom-events'

/** The bar leaves with the selection: whoever pressed something on it goes on from the row picked last. */
export function useBackToRow(picked: number): void {
  const leaveFocusAround = useFocusAround()

  // biome-ignore lint/correctness/useExhaustiveDependencies: with each pick another row is the last.
  useEffect(() => {
    const row = document.activeElement?.closest('[role="listitem"]')
    if (row) leaveFocusAround(row)
  }, [picked, leaveFocusAround])
}
