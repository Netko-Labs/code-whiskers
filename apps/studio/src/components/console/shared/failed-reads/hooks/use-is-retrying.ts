import { useIsFetching } from '@tanstack/react-query'
import { isMissing } from '../utils'

/** Whether something on the page that did not load is asked again right now. */
export function useIsRetrying(): boolean {
  return useIsFetching({ type: 'active', predicate: isMissing }) > 0
}
