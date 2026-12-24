import { useConsoleScope } from '@/components/console/shared/console-scope'
import { useRetentionDays } from '../../../range-picker'
import type { QuietSignal, QuietState } from '../types'
import { quietReasonOf } from '../utils'
import { useLastHeard } from './use-last-heard'

/** Asks when anything last arrived before a page talks about setup. */
export function useQuietWindow(signal: QuietSignal, isFiltered: boolean): QuietState {
  const { projectIds } = useConsoleScope()
  const retentionDays = useRetentionDays()
  const { data: lastAt, isPending } = useLastHeard(signal)

  return {
    reason: isPending ? undefined : quietReasonOf({ isFiltered, lastAt, retentionDays }),
    retentionDays,
    projectId: projectIds?.length === 1 ? projectIds[0] : undefined,
  }
}
