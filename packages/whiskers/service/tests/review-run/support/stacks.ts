import { BOT } from './constants'
import type { FakePull, FakeReview } from './types'

const NOTHING_LEFT = { hasNextPage: false, endCursor: null }

/** GitHub dates in whole seconds. */
const dated = (at: Date): string => new Date(Math.floor(at.getTime() / 1_000) * 1_000).toISOString()

export const ago = (seconds: number): Date => new Date(Date.now() - seconds * 1_000)

export const reviewRow = ({ at, ...review }: FakeReview, index: number) => ({
  ...review,
  id: index + 1,
  user: BOT,
  ...(at && { submitted_at: dated(at) }),
})

export const layerOf = ({ stack }: FakePull) =>
  stack && { number: stack.number, position: stack.position, base: { ref: stack.base, sha: null } }

/** No conversation is ever found, and of the timeline only when a pull request joined its stack. */
export function answerToQuery({ query, variables }: Record<string, unknown>, pulls: FakePull[]) {
  const { pr } = variables as { pr?: number }
  const stack = pulls.find(({ number }) => number === pr)?.stack
  const pullRequest = String(query).includes('ADDED_TO_STACK_EVENT')
    ? { timelineItems: { nodes: stack ? [{ createdAt: dated(stack.joinedAt) }] : [] } }
    : { reviewThreads: { pageInfo: NOTHING_LEFT, nodes: [] } }
  return { data: { repository: { pullRequest } } }
}
