import { DEFAULT_BOT_HANDLE, type LoopGap, UNLISTED_FILES } from '@code-whiskers/studio-domain'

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

const callForReview = (handle = DEFAULT_BOT_HANDLE): string => `@${handle} review`

/** Said where `request_review` is refused: after a handover, and after too many for one push. */
export const personMayAsk = (handle?: string): string =>
  `a person can ask for another review on GitHub (${callForReview(handle)})`

/** An agent may split a long change; to have it reviewed without a file is not for it to decide. */
function whoReads({ files }: LoopGap): string {
  const person = 'another review would leave out the same, so a person has to read it'
  return files.includes(UNLISTED_FILES)
    ? person
    : `${person}. They may then list it as not reviewed under Repositories in the console and press Re-run on the check: their decision, not yours`
}

export function howToFill(gap: LoopGap, mayAskAgain: boolean, handle?: string): string {
  if (!isFillable(gap)) return whoReads(gap)
  return mayAskAgain
    ? `push again or call request_review (on GitHub: ${callForReview(handle)})`
    : personMayAsk(handle)
}
