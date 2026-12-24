import { useScopeReach } from '@/components/console/shared/console-scope'
import type { QuietSignal } from '../types'
import { useLastHeard } from './use-last-heard'

/** Nothing was ever sent here, so there is nothing to search, sort, pause or save either. */
export function useIsUnused(signal: QuietSignal): boolean {
  const { reach } = useScopeReach()
  const { data: lastAt } = useLastHeard(signal)
  return reach === 'none' || (reach === 'ready' && lastAt === null)
}
