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

/**
 * Whether a push brought nothing of the author's to read, and its review goes on with the last round:
 * a rebase or another base branch, also when files are read again for it, or a push that is not read.
 */
export const isSameRound = ({ delta, plan }: Pick<PullRequestReading, 'delta' | 'plan'>): boolean =>
  delta !== null && (delta.raw === null || plan.chunks.length === 0)

/** Where the change was read before; undefined when it is another one. */
export function readBefore(
  { delta, previous }: PullRequestReading,
  { headSha, baseRef }: Review,
): string | undefined {
  if (delta?.raw !== null) return undefined
  const isOnlyOnNewBase = delta.from === headSha && !isSameBase(previous?.review.baseRef, baseRef)
  return isOnlyOnNewBase ? 'on the old base branch' : `in ${delta.from.slice(0, 7)}`
}

/** The files the reviewer is shown, whole or in part. */
export const shownFiles = ({ chunks }: ChunkPlan): string[] => [
  ...new Set(chunks.flatMap(sectionsOf).map(pathOf)),
]

/** Of a change that was read before, the files that were read here once more, and to their end. */
export function readAgain(
  { delta, plan }: PullRequestReading,
  { unread }: ReviewCoverage,
): string[] {
  if (delta?.raw !== null) return []
  return shownFiles(plan).filter((shown) => !unread.some(({ file }) => file === shown))
}

/** What a rebase or another base branch left as that review has read it. */
export function unchangedSince(
  review: Review,
  diff: string,
  change: ReadChange | null,
): SameChange | null {
  const then = storedChange(review)
  return then && change ? sameChange(review.headSha, diff, then, change) : null
}

/**
 * The conversations where their code is now. GitHub counts their lines anew only some time after a
 * push, and loses some. A review that goes on with the last round takes them on from where that had
 * them, else from the commit GitHub counted on, if a round read the same change there.
 */
export function threadsNow(
  threads: PriorThread[],
  read: Pick<PullRequestReading, 'change' | 'delta' | 'diff' | 'history' | 'plan' | 'previous'>,
): PriorThread[] {
  const { change, delta, diff, history, previous } = read
  const rows = previous ? [...previous.findings, ...previous.review.answered] : []
  const placeOf = (thread: PriorThread): Place | null => {
    const row = rows.find((candidate) => isRowOf(candidate, thread))
    if (row?.line && delta && isSameRound(read)) return placeSince(delta, row.file, row.line)
    const then = history.reviews.find(
      ({ headSha, readChange }) => readChange && headSha === thread.countedOn,
    )
    const since = then && unchangedSince(then, diff, change)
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
