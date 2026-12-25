import { useEffect, useRef, useState } from 'react'
import type { ArrivalMemory } from '../types'
import { arrivalsSince } from '../utils'

const NONE: ReadonlyMap<string, string> = new Map()

/** Rows that changed while the page was open. `null` while there is no answer to compare with. */
export function useArrivals(answer: ArrivalMemory | null): ReadonlyMap<string, string> {
  const last = useRef<ArrivalMemory | null>(null)
  const [arrivals, setArrivals] = useState(NONE)

  useEffect(() => {
    if (!answer) return
    const moved = arrivalsSince(last.current, answer)
    last.current = answer
    setArrivals((current) => (moved.size > 0 || current.size > 0 ? moved : current))
  }, [answer])

  return arrivals
}
