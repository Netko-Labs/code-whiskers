import { GITHUB_APP_GUIDE_URL } from '../../worker-words'
import { GITHUB_APP_VARIABLE, REVIEWER_SETTINGS } from './constants'
import type { SetupRemedy } from './types'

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
