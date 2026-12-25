import type { InstanceReviewer } from '@/integrations/studio-api'
import { GITHUB_APP_GUIDE_URL, needOf, workerSentence } from '../../worker-words'
import { GITHUB_APP_VARIABLE, REVIEWER_SETTINGS } from './constants'
import type { SetupHurdle, SetupRemedy } from './types'

export const GUIDE = {
  action: 'Open the guide',
  link: { kind: 'external', href: GITHUB_APP_GUIDE_URL },
} as const satisfies SetupRemedy

export const AI_REVIEWER = {
  action: 'Open the AI reviewer',
  link: { kind: 'path', path: '/console/settings/general', hash: 'ai-reviewer' },
} as const satisfies SetupRemedy

/** Where to set what a review failed over, told from the worker's words; null for any other cause. */
export function remedyOf(cause: string | null | undefined): SetupRemedy | null {
  if (cause?.includes(REVIEWER_SETTINGS)) return AI_REVIEWER
  return cause?.includes(GITHUB_APP_VARIABLE) ? GUIDE : null
}

/** What has to be set before this instance has an App to install, in the worker's words. */
export function appHurdleOf(
  reviewer: Pick<InstanceReviewer, 'github'> | undefined,
): SetupHurdle | null {
  const cause = reviewer?.github?.app
  return cause ? { how: workerSentence(cause), ...GUIDE } : null
}

/** What keeps every review from running, in the worker's words. */
export function reviewHurdleOf({
  github,
  problems,
}: Pick<InstanceReviewer, 'github' | 'problems'>): SetupHurdle | null {
  const cause = github?.app ?? github?.webhooks
  if (cause) return { how: workerSentence(cause), ...GUIDE }
  const need = problems.map(needOf).find(({ isForReviews }) => isForReviews)
  return need ? { how: workerSentence(need.missing), ...AI_REVIEWER } : null
}
