import type { LoopHistory } from '../queries'
import { DISMISSED_IN_CONSOLE } from './constants'
import { withAnswered } from './loop'
import { dismissalNotes, type FindingName, matchDismissals, suppressedFindings } from './settle'
import { fetchSuppressions } from './suppressions'
import type { Suppressed } from './types'

/** What the console dismissed in a repository; nothing while studio is silent. */
export const dismissalsIn = async (scope: string): Promise<Suppressed[]> =>
  suppressedFindings(await fetchSuppressions(scope))

/**
 * Which findings of one pull request those are about. Their rows stay on the review, to be brought
 * back from there; whoever says what is open leaves them out.
 */
export const dismissedBy = (
  suppressed: Suppressed[],
  findings: FindingName[],
): ((row: FindingName) => boolean) => matchDismissals(suppressed, findings)

/** The same from all that was raised on it: one that was answered in between is known by that too. */
export const dismissedAmong = async (scope: string, history: LoopHistory) =>
  dismissedBy(await dismissalsIn(scope), withAnswered(history).findings)

/** The words of each: who ignored it on GitHub and why, or that it was put away in the console. */
export async function dismissalWordsAmong(scope: string, history: LoopHistory) {
  const noteOn = dismissalNotes(await dismissalsIn(scope), withAnswered(history).findings)
  return (row: FindingName): string | undefined => {
    const note = noteOn(row)
    return note === undefined ? undefined : note || DISMISSED_IN_CONSOLE
  }
}
