import { useEffect, useState } from 'react'
import { REVEAL_HOLD_MS } from '../constants'

/**
 * True once nothing is awaited or the wait got too long. It never goes back, not even within the
 * same tick: what it lets in may ask again for what it waited for, and would take itself away.
 */
export function useIsRevealed(isWaiting: boolean): boolean {
  const [isRevealed, setRevealed] = useState(!isWaiting)
  if (!isWaiting && !isRevealed) setRevealed(true)

  useEffect(() => {
    if (isRevealed) return
    const timer = setTimeout(() => setRevealed(true), REVEAL_HOLD_MS)
    return () => clearTimeout(timer)
  }, [isRevealed])

  return isRevealed || !isWaiting
}
