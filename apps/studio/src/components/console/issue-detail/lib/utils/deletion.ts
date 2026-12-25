import { countOf } from '@/components/shared/stats'
import { isNotFound, isRefusal } from '@/integrations/observability'
import type { WhiskersIssue } from '@/integrations/whiskers'
import { failureReason } from '@/shared/failure-reason'

/** What goes with an issue, what comes of the error, and the places that keep its words. */
export function issueDeletionWords({ eventCount }: Pick<WhiskersIssue, 'eventCount'>): string {
  const events = countOf(eventCount, 'event is', 'events are')
  return `Its ${events} deleted, and so is every comment, decision and alert about it. The same error opens a new issue when it comes again. Logs, traces and the messages an alert already sent stay where they are.`
}

export const deletedWords = (isGone: boolean): string =>
  isGone ? 'Issue deleted' : 'Deleting the issue takes longer than usual. It goes on by itself.'

/**
 * Only a refusal says that it was not deleted; without an answer it may have been. This address is
 * unknown only to a studio of before issues could be deleted, which is about to be replaced.
 */
export function notDeletedWords(error: unknown): string {
  if (!isRefusal(error)) {
    return 'The server did not answer, so the issue may still be there. Try again in a moment.'
  }
  if (isNotFound(error)) return 'Not deleted: CodeWhiskers is being updated. Try again in a moment.'
  return `Not deleted: ${failureReason(error)}`
}
