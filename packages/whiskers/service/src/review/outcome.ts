import { createLogger } from '@code-whiskers/logger'
import { mapWithConcurrency, type TokenTally } from '../shared/llm'
import { pathOf, sectionsOf, splitChunk, type UnreadPart } from './chunk'
import { mergeReviews, reviewChunk } from './llm'
import {
  type ReviewCommit,
  type ReviewProvider,
  ReviewProviderError,
  type ReviewSession,
} from './providers'
import type { ChunkOutcome, ReviewOutcome } from './types'

const logger = createLogger('whiskers-review')

// A malformed sample counts as transient too: cheap models emit unparseable JSON
// a few percent of the time, and a fresh sample almost always parses.
const TRANSIENT_ERROR =
  /timed out|timeout|abort|429|5\d\d|overloaded|rate limit|no object generated|could not parse|did not match schema/i
// A timeout says the prompt was too big for the window, not that the provider is
// unwell — the same chunk will time out again, so that retry splits instead.
const TIMEOUT_ERROR = /timed out|timeout|abort/i
const RETRY_BASE_MS = 1_500
// Halving twice turns one 24k chunk into four; past that the timeout is not size.
const MAX_SPLIT_DEPTH = 2
const NOTHING_REVIEWABLE =
  'Nothing reviewable changed — the diff is empty or only touches skipped files (lockfiles, generated or vendored code, binaries).'
const NOTHING_READ = 'Everything reviewable in this change is too long to read.'

/** Said of a push that only merged the base branch, or touched only what no review reads. */
export function nothingNewSince(sha: string): string {
  return `Nothing reviewable of this pull request changed since ${sha.slice(0, 7)}; the last review still stands.`
}

/** Full jitter — four chunks retrying in lockstep would re-create the congestion. */
function backoffMs(attempt: number): number {
  const ceiling = RETRY_BASE_MS * 2 ** (attempt - 1)
  return Math.round(ceiling * (0.5 + Math.random() * 0.5))
}

function combineOutcomes(outcomes: ChunkOutcome[]): ChunkOutcome {
  const usable = outcomes.flatMap((o) => (o.review ? [o.review] : []))
  return {
    review: usable.length > 0 ? mergeReviews(usable) : null,
    reviewed: outcomes.reduce((sum, o) => sum + o.reviewed, 0),
    attempted: outcomes.reduce((sum, o) => sum + o.attempted, 0),
    failed: outcomes.flatMap((o) => o.failed),
  }
}

function failedOutcome(chunk: string): ChunkOutcome {
  return { review: null, reviewed: 0, attempted: 1, failed: sectionsOf(chunk).map(pathOf) }
}

/**
 * Up to the session's attempts per chunk with jittered backoff. A chunk that still
 * fails resolves to a `null` review rather than throwing: one unlucky section
 * must not discard the findings from every other one. A provider failure is not
 * the chunk's: it ends the attempt for the review-level retry to judge.
 */
export async function reviewChunkWithRetry(
  session: ReviewSession,
  chunk: string,
  context: string,
  tokens: TokenTally,
  depth = 0,
): Promise<ChunkOutcome> {
  const { maxAttempts, splitsOnTimeout } = session.retry
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return {
        review: await reviewChunk(session, chunk, context, tokens),
        reviewed: 1,
        attempted: 1,
        failed: [],
      }
    } catch (error) {
      if (error instanceof ReviewProviderError) throw error
      const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
      const last = attempt === maxAttempts
      if (!TRANSIENT_ERROR.test(message) || last) {
        logger.warn({ err: message, attempt }, 'chunk failed — skipping this section')
        return failedOutcome(chunk)
      }

      if (splitsOnTimeout && TIMEOUT_ERROR.test(message) && depth < MAX_SPLIT_DEPTH) {
        const halves = splitChunk(chunk)
        if (halves.length > 1) {
          logger.warn({ attempt, depth, chars: chunk.length }, 'chunk timed out — splitting')
          return combineOutcomes(
            await Promise.all(
              halves.map((half) => reviewChunkWithRetry(session, half, context, tokens, depth + 1)),
            ),
          )
        }
      }

      await new Promise((resolve) => setTimeout(resolve, backoffMs(attempt)))
      logger.warn({ err: message, attempt }, 'transient chunk failure — retrying')
    }
  }
  return failedOutcome(chunk)
}

/** Every chunk through one provider session — a checkout opens only when there is work. */
export async function reviewChunks(
  provider: ReviewProvider,
  target: ReviewCommit,
  chunks: string[],
  context: string,
  tokens: TokenTally,
): Promise<ChunkOutcome[]> {
  if (chunks.length === 0) return []
  const session = await provider.open(target)
  try {
    return await mapWithConcurrency(
      chunks,
      (chunk) => reviewChunkWithRetry(session, chunk, context, tokens),
      provider.concurrency,
    )
  } finally {
    await session.close()
  }
}

/**
 * Nothing to read and nothing left unread means nothing reviewable, which approves. Every section
 * failing is a real failure; some failing is a partial review, and a partial review beats telling
 * the author to push again for nothing. What was too long to ask about counts as missing too.
 */
export function resolveOutcome(
  outcomes: ChunkOutcome[],
  tooLong: UnreadPart[] = [],
  whyNothing = tooLong.length > 0 ? NOTHING_READ : NOTHING_REVIEWABLE,
): ReviewOutcome {
  const unread = tooLong.map(({ file }) => ({ file, reason: 'too_long' as const }))
  const left = tooLong.reduce((sum, { sections }) => sum + sections, 0)
  if (outcomes.length === 0) {
    return {
      review: { findings: [], summary: whyNothing, verdict: left > 0 ? 'comment' : 'approve' },
      coverage: { reviewed: 0, total: left, unread },
    }
  }

  const { review, reviewed, attempted, failed } = combineOutcomes(outcomes)
  if (!review) throw new Error(`all ${attempted} diff sections failed to review`)
  const missed = [...new Set(failed)].map((file) => ({ file, reason: 'failed' as const }))
  return {
    review,
    coverage: { reviewed, total: attempted + left, unread: [...missed, ...unread] },
  }
}
