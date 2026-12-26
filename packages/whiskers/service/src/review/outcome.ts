import { createLogger } from '@code-whiskers/logger'
import { mapWithConcurrency, type TokenTally } from '../shared/llm'
import { asCode, listed, plural } from '../shared/words'
import { pathOf, sectionsOf, splitChunk, type UnreadPart } from './chunk'
import { withoutCoverage } from './coverage'
import type { SecondLook } from './delta'
import { failureReasonOf, isUselessAnswer } from './failures'
import { mergeReviews, reviewChunk } from './llm'
import { ReviewProviderError, type ReviewSession, type SessionOnDemand } from './providers'
import { backoffMs, hasTimedOut, isWorthAsking } from './retry'
import type { ChunkOutcome, ReviewOutcome } from './types'

const logger = createLogger('whiskers-review')

// Halving twice turns one 24k chunk into four; past that the timeout is not size.
const MAX_SPLIT_DEPTH = 2
const NOTHING_REVIEWABLE =
  'Nothing reviewable changed — the diff is empty or only touches skipped files (lockfiles, build output, generated or vendored code, binaries).'
const NOTHING_READ = 'Everything reviewable in this change is too long to read.'
const MAX_NAMED = 5
/** Not a word of lock files: somebody decided this. */
export const ALL_LEFT_OUT =
  'Nothing was read — all there was to review here is on this repository’s list of what is not reviewed.'

/** What else the code brought can settle a blocker of a review that stands. */
function exceptSettled(settled: number): string {
  if (settled === 0) return ''
  return `, but ${settled === 1 ? 'one blocker of it is' : `${settled} blockers of it are`} settled`
}

/** The console knows it by these words, and so does whoever reads the check. */
function readAgainNote(again: string[]): string {
  const names = listed(again.map(asCode), MAX_NAMED)
  return `${plural(again.length, 'file')} read again that the base branch changed as well: ${names}.`
}

/** Said above what the reviewer made of a push, when it was shown such files as well. */
export const withReadAgain = (summary: string, again: string[]): string =>
  again.length > 0 ? `${readAgainNote(again)}\n${summary}` : summary

/** Said of a push that brought nothing of the author's that a review reads. */
export function nothingNewSince(sha: string, settled = 0, again: string[] = []): string {
  const nothing = `Nothing reviewable of this pull request changed since ${sha.slice(0, 7)}`
  const stands = `the last review still stands${exceptSettled(settled)}.`
  return again.length > 0
    ? `${nothing}, with ${readAgainNote(again)} For the rest ${stands}`
    : `${nothing}; ${stands}`
}

/** Said of a merge, a rebase or a new base branch that left the change as it was read `where`. */
export function sameChangeAs(where: string, { again, isWhole, settled }: SecondLook): string {
  const same = `The same change as ${where}`
  const stands = `that review still stands${exceptSettled(settled)}.`
  if (again.length > 0) return `${same}, with ${readAgainNote(again)} For the rest ${stands}`
  return isWhole
    ? `${same}, so it was not read again; ${stands}`
    : `${same}. For the rest ${stands}`
}

const SAME_CHANGE = /^The same change as (?:in [0-9a-f]{7}|on the old base branch)/
const READ_AGAIN =
  /^(?:.+, with )?([\d,]+ files? read again) that the base branch changed as well: /

/** The same in short, for a title. Of a stored review nothing but its summary says it. */
export function originOf(summary: string): string {
  const [said = ''] = withoutCoverage(summary).split('\n')
  const [same = ''] = SAME_CHANGE.exec(said) ?? []
  const [, again] = READ_AGAIN.exec(said) ?? []
  return [same.replace('The', 'the'), again].filter(Boolean).join(', with ')
}

function combineOutcomes(outcomes: ChunkOutcome[]): ChunkOutcome {
  const usable = outcomes.flatMap((o) => (o.review ? [o.review] : []))
  return {
    review: usable.length > 0 ? mergeReviews(usable) : null,
    reviewed: outcomes.reduce((sum, o) => sum + o.reviewed, 0),
    attempted: outcomes.reduce((sum, o) => sum + o.attempted, 0),
    failed: outcomes.flatMap((o) => o.failed),
    errors: outcomes.flatMap((o) => o.errors),
  }
}

const failedOutcome = (chunk: string, errors: unknown[]): ChunkOutcome => ({
  review: null,
  reviewed: 0,
  attempted: 1,
  failed: sectionsOf(chunk).map(pathOf),
  errors,
})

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
        errors: [],
      }
    } catch (error) {
      if (error instanceof ReviewProviderError) throw error
      const last = attempt === maxAttempts
      if (!isWorthAsking(error) || last) {
        logger.warn({ err: error, attempt }, 'chunk failed — skipping this section')
        return failedOutcome(chunk, [error])
      }

      // A timeout says the prompt was too big for the window, not that the provider is unwell: the
      // same chunk will time out again, so that retry splits instead.
      if (splitsOnTimeout && hasTimedOut(error) && depth < MAX_SPLIT_DEPTH) {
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
      logger.warn({ err: error, attempt }, 'transient chunk failure — retrying')
    }
  }
  return failedOutcome(chunk, [])
}

/** Every chunk through one provider session, which stays closed when there is nothing to read. */
export async function reviewChunks(
  session: SessionOnDemand,
  chunks: string[],
  context: string,
  tokens: TokenTally,
  concurrency?: number,
): Promise<ChunkOutcome[]> {
  if (chunks.length === 0) return []
  const opened = await session.open()
  return await mapWithConcurrency(
    chunks,
    (chunk) => reviewChunkWithRetry(opened, chunk, context, tokens),
    concurrency,
  )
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

  const { review, reviewed, attempted, failed, errors } = combineOutcomes(outcomes)
  if (!review) {
    const why = [...new Set(errors.map(failureReasonOf))].join('; ')
    const message =
      attempted === 1 && why
        ? why
        : `all ${attempted} diff sections failed to review${why && `: ${why}`}`
    const kind = errors.every(isUselessAnswer) ? 'permanent' : 'transient'
    throw new ReviewProviderError(message, { kind })
  }
  const missed = [...new Set(failed)].map((file) => ({ file, reason: 'failed' as const }))
  return {
    review,
    coverage: { reviewed, total: attempted + left, unread: [...missed, ...unread] },
  }
}
