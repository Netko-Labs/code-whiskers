import { useCallback, useEffect, useRef } from 'react'

/**
 * Whether the page that asked is still open when its answer comes. Whoever went on meanwhile may be
 * told what became of it, but is not taken away from where they are now.
 */
export function useStillHere(): () => boolean {
  const isHere = useRef(false)

  useEffect(() => {
    isHere.current = true
    return () => {
      isHere.current = false
    }
  }, [])

  return useCallback(() => isHere.current, [])
}
