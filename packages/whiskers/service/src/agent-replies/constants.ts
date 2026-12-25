/** Each answer is a model call, and with the Claude checker a checkout and a process of its own. */
export const MAX_ANSWERS_AT_ONCE = 2
/** How often an objection looks whether the review it waits for has ended, and for how long. */
export const REVIEW_POLL_MS = 5_000
export const REVIEW_WAIT_MS = 30 * 60_000
/** A check that came to nothing may be asked for once more in the same round. */
export const MAX_FAILED_RULINGS = 2

export const WHAT_IS_LEFT =
  'It can be checked again after the next push that changes code; to settle it sooner, a person resolves this conversation.'
export const ALREADY_RULED = `Checked already in round {round}: the finding stands. ${WHAT_IS_LEFT}`
export const NO_MORE_TRIES = `Not checked again: the check came to nothing twice in round {round}. ${WHAT_IS_LEFT}`
export const OPENED_AGAIN =
  'Not checked again: this conversation was closed once, and somebody opened it again. A person settles the finding, by resolving it.'
export const PULL_REQUEST_CLOSED = 'Not checked: this pull request is no longer open.'
export const UNPROVEN =
  'Not settled: the check found the finding wrong, but quoted no line of the code that shows it, so the finding stays open. Disagree again and name the file and line that prove it.'
