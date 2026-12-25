import { use } from 'react'
import { ErrorDescription } from '../error-description'
import type { RetryState } from '../types'
import { RETRY_LABEL, RETRYING_LABEL } from '../values'

/** The message stands still while what failed is asked again, so the way to ask says that it is. */
export function useRetryState(): RetryState {
  const { isRetrying } = use(ErrorDescription)
  return { isRetrying, label: isRetrying ? RETRYING_LABEL : RETRY_LABEL }
}
