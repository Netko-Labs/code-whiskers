import { createLogger } from '@code-whiskers/logger'
import type { Review } from '@code-whiskers/whiskers-domain'
import { isSameBase } from '../../shared/review-state'
import { type ChunkPlan, pathOf, sectionsOf } from '../chunk'
import {
  type Place,
  placeSince,
  type ReadChange,
  type SameChange,
  sameChange,
  storedChange,
} from '../delta'
import type { ReviewCoverage } from '../render'
import { isRowOf } from '../settle'
import type { PriorThread } from '../types'
import type { PullRequestReading } from './types'

const logger = createLogger('whiskers-review')

/** The files the reviewer is shown, whole or in part. */
export const shownFiles = ({ chunks }: ChunkPlan): string[] => [
  ...new Set(chunks.flatMap(sectionsOf).map(pathOf)),
]

/**
 * Whether a push brought nothing of the author's to read, and its review goes on with the last round:
 * a rebase, a merge of the base branch or another one, also when files are read again for it, or a
 * push that is not read.
 */
export function isSameRound({ delta, plan }: Pick<PullRequestReading, 'delta' | 'plan'>): boolean {
  if (!delta) return false
  const own = new Set(sectionsOf(delta.own).map(pathOf))
  return !shownFiles(plan).some((file) => own.has(file))
}

/** Where the change was read before; undefined when it is another one, or that is this very commit. */
export function readBefore(
  { delta, previous }: PullRequestReading,
  { headSha, baseRef }: Review,
): string | undefined {
  if (!delta?.moves) return undefined
  if (delta.from !== headSha) return `in ${delta.from.slice(0, 7)}`
  return isSameBase(previous?.review.baseRef, baseRef) ? undefined : 'on the old base branch'
}

/** The files that were read here once more, and to their end. */
export const readAgain = ({ again }: PullRequestReading, { unread }: ReviewCoverage): string[] =>
  again.filter((shown) => !unread.some(({ file }) => file === shown))

/** What is there now of the change that review has read, if it is still the same one. */
export function unchangedSince(review: Review, change: ReadChange | null): SameChange | null {
  const then = storedChange(review)
  return then && change ? sameChange(review.headSha, then, change) : null
}

/**
 * The conversations where their code is now. GitHub counts their lines anew only some time after a
 * push, and loses some. After a rebase or a merge they are taken from where the last review had them,
 * else from the commit GitHub counted on, if a round read the same change there.
 */
export function threadsNow(
  threads: PriorThread[],
  read: Pick<PullRequestReading, 'again' | 'change' | 'delta' | 'history' | 'plan' | 'previous'>,
): PriorThread[] {
  const { again, change, delta, history, previous } = read
  const rows = previous ? [...previous.findings, ...previous.review.answered] : []
  const isMoved = isSameRound(read) || again.length > 0
  const placeOf = (thread: PriorThread): Place | null => {
    const row = rows.find((candidate) => isRowOf(candidate, thread))
    if (row?.line && delta && isMoved) return placeSince(delta, row.file, row.line)
    const then = history.reviews.find(
      ({ headSha, readChange }) => readChange && headSha === thread.countedOn,
    )
    const since = then && unchangedSince(then, change)
    return since ? placeSince(since, thread.path, thread.line) : null
  }
  return threads.map((thread) => {
    const place = placeOf(thread)
    return place?.line ? { ...thread, path: place.file, line: place.line } : thread
  })
}

/** A review goes on without what it could not fetch, and the log says what that was. */
export function warnWithout<T>(what: string, fallback: T) {
  return (error: unknown): T => {
    logger.warn({ err: error }, `${what} unavailable`)
    return fallback
  }
}
