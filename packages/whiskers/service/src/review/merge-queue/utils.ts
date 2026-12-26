import type { Review } from '@code-whiskers/whiskers-domain'
import type { PrRef } from '../github'
import { unreadWord } from '../render'
import type { CheckCompletion } from '../types'
import { QUEUE_BRANCH, WITHOUT_VERDICT } from './constants'

const AGAIN = 'add it to the queue again'

/** The pull request a queue built its commit for, or null when the name does not say. */
export function queuedPull(branch: string): number | null {
  return Number(QUEUE_BRANCH.exec(branch)?.[1]) || null
}

export const linkOf = ({ owner, repo, prNumber }: PrRef): string =>
  `[#${prNumber}](https://github.com/${owner}/${repo}/pull/${prNumber})`

const said = (
  conclusion: CheckCompletion['conclusion'],
  title: string,
  summary: string,
): CheckCompletion => ({ conclusion, output: { title, summary, annotations: [] } })

/** GitHub counts `neutral` as passed: a queue is not held for want of anything to go by. */
export const nothingToGoBy = (title: string, why: string): CheckCompletion =>
  said('neutral', title, `${why} This check does not hold the queue.`)

export const leftUnread = (ref: PrRef, isCleared: boolean): CheckCompletion =>
  nothingToGoBy(
    `#${ref.prNumber}: not reviewed${isCleared ? ' again' : ''}`,
    `${unreadWord(linkOf(ref), isCleared)}: reviews were paused when it was due.`,
  )

/** The verdict was to be replaced, so the one from before clears nothing. */
export const withoutVerdict = (ref: PrRef, { status }: Pick<Review, 'status'>): CheckCompletion =>
  said(
    'failure',
    `#${ref.prNumber} holds the queue: ${WITHOUT_VERDICT[status]}`,
    `${linkOf(ref)} has no verdict to go by: ${WITHOUT_VERDICT[status]}. Once the check on the pull request is green, ${AGAIN}.`,
  )

/** The check of the pull request, on the queue's commit. Its findings have their threads. */
export function queuedVerdict(
  ref: PrRef,
  { conclusion, output }: CheckCompletion,
): CheckCompletion {
  const isPassed = conclusion === 'success'
  const about = `#${ref.prNumber}${isPassed ? '' : ' holds the queue'}: ${output.title}`
  const summary = isPassed
    ? `What the review of ${linkOf(ref)} says. The commit of the merge queue was not read again.`
    : `${linkOf(ref)} may not be merged yet. Settle what its review asks for, then ${AGAIN}.`
  return {
    conclusion,
    output: {
      ...output,
      title: about,
      summary: `${summary}\n\n${output.summary}`,
      annotations: [],
    },
  }
}
