import { useCallback, useEffect, useState } from 'react'
import { useSyncOnVisible } from '../../dom-events'
import { eachMinute } from '../utils'

/**
 * The time, renewed every full minute with its caller, and when its tab comes back to the front: an
 * age on a page left open keeps counting, and two places that go by the same clock never disagree.
 */
export function useMinute(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => eachMinute(setNow), [])
  useSyncOnVisible(useCallback(() => setNow(new Date()), []))
  return now
}
