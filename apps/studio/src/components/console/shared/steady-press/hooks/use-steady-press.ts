import { useCallback, useEffect, useRef } from 'react'
import { flash } from '../../flash'
import type { Decidable, SteadyPress } from '../types'
import { firstSeen, isTooSoon, seenNow, unchangedNote } from '../utils'

/**
 * A teammate's decision turns Resolve into Reopen under the hand, and a press that was on its way
 * meant Resolve. Within the time it takes to read the new word it changes nothing, and says why.
 */
export function useSteadyPress({ id, name, standing }: Decidable): SteadyPress {
  const seen = useRef(firstSeen({ id, standing }))
  useEffect(() => {
    seen.current = seenNow(seen.current, { id, standing }, performance.now())
  }, [id, standing])

  return useCallback(
    (decide) => {
      const at = performance.now()
      if (isTooSoon(seen.current, at)) return flash(unchangedNote({ name, standing }))
      seen.current = { ...seen.current, decided: { at, from: standing } }
      decide()
    },
    [name, standing],
  )
}
