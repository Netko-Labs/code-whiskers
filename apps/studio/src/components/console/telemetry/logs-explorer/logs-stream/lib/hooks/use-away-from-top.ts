import { type RefObject, useEffect, useRef, useState } from 'react'
import { TOP_MARGIN } from '../values'

/** Whether the element at the top of the list has scrolled out of sight. */
export function useAwayFromTop(): { topRef: RefObject<HTMLDivElement | null>; isAway: boolean } {
  const [isAway, setIsAway] = useState(false)
  const topRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!topRef.current) return
    const observer = new IntersectionObserver(
      ([entry]) => setIsAway(entry ? !entry.isIntersecting : false),
      { rootMargin: `-${TOP_MARGIN}px 0px 0px 0px` },
    )
    observer.observe(topRef.current)
    return () => observer.disconnect()
  }, [])

  return { topRef, isAway }
}
