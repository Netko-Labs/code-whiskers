import { DEFAULT_BOT_HANDLE, type LoopGap, type LoopReview } from '@code-whiskers/studio-domain'

const MAX_NAMED = 3

function namesOf({ files, more_files: others = 0 }: LoopGap): string {
  const more = files.length + others - MAX_NAMED
  const named = files.slice(0, MAX_NAMED).join(', ')
  return more > 0 ? `${named} and ${more} more` : named
}

/** Whether another review may read what this one could not. */
export const isFillable = (gap: LoopGap | null | undefined): gap is LoopGap =>
  gap?.reason === 'no_answer'

/** What a review did not read: "2 of 9 sections could not be reviewed (src/api.ts)". */
export function whatIsUnread(gap: LoopGap): string {
  const { files, skipped, total } = gap
  const names = namesOf(gap)
  if (isFillable(gap)) {
    return `${skipped} of ${total} sections could not be reviewed${names && ` (${names})`}`
  }
  return `${names || 'part of the change'} ${files.length > 1 ? 'were' : 'was'} too long to read in full`
}

const callForReview = ({ bot_handle: handle = DEFAULT_BOT_HANDLE }: LoopReview): string =>
  `@${handle} review`

/** Once the review handed a pull request to a person, `request_review` is refused. */
export const personMayAsk = (review: LoopReview): string =>
  `a person can ask for another review on GitHub (${callForReview(review)})`

export function howToFill(gap: LoopGap, review: LoopReview): string {
  if (!isFillable(gap)) return 'another review would leave out the same, so a person has to read it'
  return review.verdict === 'needs_human'
    ? personMayAsk(review)
    : `push again or call request_review (on GitHub: ${callForReview(review)})`
}
