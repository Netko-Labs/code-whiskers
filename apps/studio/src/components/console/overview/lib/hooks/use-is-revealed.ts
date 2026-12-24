import { useEffect, useState } from 'react'
import { HEADLINE_HOLD_MS } from '../values'

/** True once nothing is awaited or the wait got too long; from then on it never goes back. */
export function useIsRevealed(isWaiting: boolean): boolean {
  const [isRevealed, setRevealed] = useState(false)

  useEffect(() => {
    if (isRevealed) return
    const timer = setTimeout(() => setRevealed(true), isWaiting ? HEADLINE_HOLD_MS : 0)
    return () => clearTimeout(timer)
  }, [isRevealed, isWaiting])

  return isRevealed || !isWaiting
}
