import { useState } from 'react'
import type { Stretch } from '../types'
import { ROWS_AT_ONCE } from '../values'

/** How far down a list of `total` rows is drawn. */
export function useStretch(total: number): Stretch {
  const [limit, setLimit] = useState(ROWS_AT_ONCE)
  return {
    limit,
    hasMore: total > limit,
    showMore: () => setLimit((current) => current + ROWS_AT_ONCE),
  }
}
