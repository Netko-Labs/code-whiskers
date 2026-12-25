import { formatInteger } from '@/components/shared/stats'
import { shortRelease } from '../../../../shared/issue-lifecycle'
import type { StateWords } from '../../../../shared/settings-ui'
import type { Versions, WorkerAnswer } from './types'

export function versionsOf(
  studio: string | null | undefined,
  whiskers: string | null | undefined,
): Versions {
  return {
    studio: studio ? shortRelease(studio) : null,
    whiskers: whiskers ? shortRelease(whiskers) : null,
    isSplit: !!studio && !!whiskers && studio !== whiskers,
  }
}

/** Quiet while it answers; "Needs attention" above says what to do when it does not. */
export function workerState({ status, latencyMs }: WorkerAnswer): StateWords {
  if (status === 'unreachable') return { state: 'broken', tone: 'error', text: 'Not answering' }
  if (status === 'refused') return { state: 'broken', tone: 'error', text: 'Refuses studio' }
  if (status === 'degraded') {
    return { state: 'broken', tone: 'error', text: 'Answers without its database' }
  }
  return {
    state: 'closed',
    tone: 'neutral',
    text: latencyMs === null ? 'Answers' : `Answers in ${formatInteger(latencyMs)}ms`,
  }
}
