import { useMemo } from 'react'
import type { ErrorReason } from '@/components/shared/empty-state'
import { useIsRetrying, useRefusal } from '../../../failed-reads'
import { errorReason } from '../utils'
import { useOutage } from './use-outage'

/** Why something did not load, for every page that does not know better. */
export function useErrorReason(): ErrorReason {
  const outage = useOutage()
  const refusal = useRefusal()
  const isRetrying = useIsRetrying()
  return useMemo(
    () => ({ ...errorReason(outage, refusal), isRetrying }),
    [outage, refusal, isRetrying],
  )
}
