import { HOUR_MS, MINUTE_MS, SECOND_MS } from '../shared/time'

/** Before the first alerts, whose rules go by these names. */
export const FIRST_LOOK_MS = 5 * SECOND_MS
export const LOOK_EVERY_MS = HOUR_MS
/** After a rename a hundred webhooks say the same, and for a while late ones say the opposite. */
export const HINT_PAUSE_MS = 30 * SECOND_MS
/** The pause doubles up to here while looks are in vain. */
export const LONGEST_PAUSE_MS = 5 * MINUTE_MS
/** While it is away, or not yet the version that can be told. */
export const ASK_STUDIO_EVERY_MS = 10 * SECOND_MS
/** One question may be about this many repositories. */
export const NAMES_PER_QUESTION = 100
/** What a deploy asks about: its own name and the link's. */
export const FEW_NAMES = 2
/** Octokit sends ten requests at once in all, and reviews go on meanwhile. */
export const ACCOUNTS_AT_ONCE = 5
/** For a page of what an account has. GitHub ends a request by itself after ten seconds. */
export const PAGE_ANSWER_MS = 20 * SECOND_MS
/** An account may list thousands of repositories, and a question by name waits for the App's writes. */
export const ACCOUNT_ANSWER_MS = 2 * MINUTE_MS
/** GitHub is asked whose a name is so many times in this while, for one project and in all. */
export const ASKED_WITHIN_MS = 10 * MINUTE_MS
export const MAX_QUESTIONS_OF_ONE = 5
export const MAX_QUESTIONS = 50
/** What a script waits before it asks again whose a name is that GitHub was silent about. */
export const SILENCE_WAIT_SECONDS = 30
