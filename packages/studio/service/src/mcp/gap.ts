import type { LoopGap } from '@code-whiskers/studio-domain'
import { PERSON_MAY_ASK } from './values'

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

export function howToFill(gap: LoopGap, verdict: string): string {
  if (!isFillable(gap)) return 'another review would leave out the same, so a person has to read it'
  return verdict === 'needs_human'
    ? PERSON_MAY_ASK
    : 'push again or call request_review (on GitHub: @code-whiskers review)'
}
