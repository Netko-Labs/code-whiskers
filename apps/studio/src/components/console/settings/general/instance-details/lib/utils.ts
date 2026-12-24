import { formatInteger } from '@/components/shared/stats'
import type { Versions, WorkerAnswer, WorkerState } from './types'

const FULL_SHA = /^[0-9a-f]{12,40}$/
const SHORT_SHA = 7

/** Deploys report themselves by commit; seven characters name one. */
export function shortRelease(release: string): string {
  return FULL_SHA.test(release) ? release.slice(0, SHORT_SHA) : release
}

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
export function workerState({ status, latencyMs }: WorkerAnswer): WorkerState {
  if (status === 'unreachable') return { state: 'broken', tone: 'error', text: 'Does not answer' }
  if (status === 'degraded') {
    return { state: 'broken', tone: 'error', text: 'Answers without its database' }
  }
  return {
    state: 'closed',
    tone: 'neutral',
    text: latencyMs === null ? 'Answers' : `Answers in ${formatInteger(latencyMs)} ms`,
  }
}
