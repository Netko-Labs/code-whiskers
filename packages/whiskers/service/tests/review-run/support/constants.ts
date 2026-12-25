import { expect } from 'bun:test'

/** Enough for a review and its two retries. */
export const EVERY_ATTEMPT = 3
/** Longer than it takes to ask which checks are open. */
export const A_LIST_READ_MS = 50
export const BOT = { login: 'code-whiskers[bot]' }
export const VERDICT_GOES_OUT = /POST .*\/pulls\/1\/reviews$/
export const ASKS_FOR_RULES = /GET .*\/rules\/branches\/main$/
/** The check of a commit that a pause left unread. GitHub counts `neutral` as passed. */
export const UNREAD = {
  status: 'completed',
  conclusion: 'neutral',
  output: {
    title: 'Reviews are paused',
    summary: expect.stringMatching(/^Nobody read this commit: .*Once reviews are resumed, press/s),
  },
}
