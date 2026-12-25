import { type FindingName, standingOf, suppressedFindings } from './settle'
import { fetchSuppressions } from './suppressions'
import type { Suppressed } from './types'

/** What the console dismissed in a repository; nothing while studio is silent. */
export const dismissalsIn = async (scope: string): Promise<Suppressed[]> =>
  suppressedFindings(await fetchSuppressions(scope))

/**
 * Which findings of one pull request those are about. Their rows stay on the review, to be brought
 * back from there; whoever says what is open leaves them out.
 */
export function dismissedBy(
  suppressed: Suppressed[],
  findings: FindingName[],
): (row: FindingName) => boolean {
  if (suppressed.length === 0) return () => false
  return standingOf({ threads: null, rows: [], history: findings, suppressed }).isDismissed
}

export const dismissedAmong = async (scope: string, findings: FindingName[]) =>
  dismissedBy(await dismissalsIn(scope), findings)
