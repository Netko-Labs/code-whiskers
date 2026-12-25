import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import type { LlmFinding, LlmReview } from '@code-whiskers/whiskers-domain'
import { APICallError, NoObjectGeneratedError, RetryError } from 'ai'
import { planChunks } from '../src/review/chunk'
import * as llm from '../src/review/llm'
import { resolveOutcome, reviewChunkWithRetry, sameChangeAs } from '../src/review/outcome'
import { AgentRunError, ReviewProviderError, type ReviewSession } from '../src/review/providers'
import { retryDelayFor } from '../src/review/retry'
import { createTokenTally } from '../src/shared/llm'
import { timedOut } from './support/model'

const section = (file: string) => `diff --git a/${file} b/${file}\n+${'x'.repeat(40)}\n`
const TWO_FILES = section('ok.ts') + section('bad.ts')
const FOUR_FILES = section('ok1.ts') + section('ok2.ts') + section('ok3.ts') + section('bad.ts')

const finding: LlmFinding = {
  file: 'ok.ts',
  line: 1,
  severity: 'low',
  category: 'bug',
  title: 'a finding',
  body: 'details',
  suggestion: null,
  evidence: '',
}
const review: LlmReview = { findings: [finding], summary: 'reviewed', verdict: 'approve' }
const timeout = timedOut()
const session = (maxAttempts = 3, splitsOnTimeout = true): ReviewSession => ({
  retry: { maxAttempts, splitsOnTimeout },
  review: async () => review,
  recheck: async () => ({ rulings: [] }),
  close: async () => {},
})
const SINGLE_SHOT = session()

/** Chunks with more than one file time out; any single-file chunk naming `bad.ts` fails for good. */
function mockReviewChunk() {
  return spyOn(llm, 'reviewChunk').mockImplementation(async (_session, chunk) => {
    if (chunk.split('diff --git ').length > 2) throw timeout
    if (chunk.includes('bad.ts')) throw new Error('400 invalid request')
    return review
  })
}

afterEach(() => {
  mock.restore()
})

describe('reviewChunkWithRetry', () => {
  test('a clean chunk counts as one reviewed section', async () => {
    mockReviewChunk()
    const outcome = await reviewChunkWithRetry(
      SINGLE_SHOT,
      section('ok.ts'),
      '',
      createTokenTally(),
    )
    expect(outcome).toEqual({ review, reviewed: 1, attempted: 1, failed: [], errors: [] })
  })

  test('a permanent failure counts as one skipped section, and names its file', async () => {
    mockReviewChunk()
    const outcome = await reviewChunkWithRetry(
      SINGLE_SHOT,
      section('bad.ts'),
      '',
      createTokenTally(),
    )
    expect(outcome).toMatchObject({ review: null, reviewed: 0, attempted: 1, failed: ['bad.ts'] })
  })

  test('a split whose second half fails reports the gap', async () => {
    mockReviewChunk()
    const outcome = await reviewChunkWithRetry(SINGLE_SHOT, TWO_FILES, '', createTokenTally())
    expect(outcome.review?.findings).toEqual([finding])
    expect(outcome.reviewed).toBe(1)
    expect(outcome.attempted).toBe(2)
    expect(outcome.failed).toEqual(['bad.ts'])
  })

  test('nested splits count every leaf', async () => {
    const spy = mockReviewChunk()
    const outcome = await reviewChunkWithRetry(SINGLE_SHOT, FOUR_FILES, '', createTokenTally())
    expect(outcome.reviewed).toBe(3)
    expect(outcome.attempted).toBe(4)
    expect(outcome.review?.findings).toHaveLength(3)
    expect(spy).toHaveBeenCalledTimes(7)
  })

  test('an agent session neither retries nor splits a timed-out chunk', async () => {
    const spy = mockReviewChunk()
    const outcome = await reviewChunkWithRetry(session(1, false), TWO_FILES, '', createTokenTally())
    expect(outcome).toMatchObject({ reviewed: 0, attempted: 1, failed: ['ok.ts', 'bad.ts'] })
    expect(spy).toHaveBeenCalledTimes(1)
  })

  test('a provider failure ends the attempt instead of skipping the section', async () => {
    const limited = new ReviewProviderError('Claude usage limit reached', { kind: 'transient' })
    spyOn(llm, 'reviewChunk').mockRejectedValue(limited)
    await expect(
      reviewChunkWithRetry(SINGLE_SHOT, section('ok.ts'), '', createTokenTally()),
    ).rejects.toBe(limited)
  })
})

describe('resolveOutcome', () => {
  test('no chunks approves with nothing reviewable', () => {
    const { review, coverage } = resolveOutcome([])
    expect(review.verdict).toBe('approve')
    expect(review.findings).toEqual([])
    expect(review.summary).toStartWith('Nothing reviewable changed')
    expect(coverage).toEqual({ reviewed: 0, total: 0, unread: [] })
  })

  test('a lockfile-only diff chunks to nothing', () => {
    const diff =
      'diff --git a/bun.lock b/bun.lock\n--- a/bun.lock\n+++ b/bun.lock\n@@ -1 +1 @@\n-a\n+b\n'
    expect(planChunks(diff, []).chunks).toEqual([])
  })

  test('coverage sums leaf sections across chunks', () => {
    const { coverage } = resolveOutcome([
      { review, reviewed: 1, attempted: 2, failed: ['bad.ts'], errors: [timeout] },
      { review, reviewed: 1, attempted: 1, failed: [], errors: [] },
    ])
    expect(coverage).toEqual({
      reviewed: 2,
      total: 3,
      unread: [{ file: 'bad.ts', reason: 'failed' }],
    })
  })

  test('sections too long to ask about are missing from the coverage, file by file', () => {
    const { coverage } = resolveOutcome(
      [{ review, reviewed: 8, attempted: 8, failed: [], errors: [] }],
      [{ file: 'src/huge.ts', sections: 7 }],
    )
    expect(coverage).toEqual({
      reviewed: 8,
      total: 15,
      unread: [{ file: 'src/huge.ts', reason: 'too_long' }],
    })
  })

  test('a change nothing of which could be read is not approved', () => {
    const { review, coverage } = resolveOutcome([], [{ file: 'src/huge.ts', sections: 1 }])
    expect(review.verdict).toBe('comment')
    expect(coverage).toMatchObject({ reviewed: 0, total: 1 })
  })

  test('every section failing still throws', () => {
    expect(() =>
      resolveOutcome([
        { review: null, reviewed: 0, attempted: 2, failed: ['a.ts'], errors: [] },
        { review: null, reviewed: 0, attempted: 1, failed: ['b.ts'], errors: [] },
      ]),
    ).toThrow('all 3 diff sections failed to review')
  })
})

describe('when every section fails, the review says why', () => {
  const refusal = (statusCode: number) =>
    new APICallError({
      message: 'Incorrect API key provided: sk-live-1234',
      url: 'https://provider.example/v1',
      requestBodyValues: {},
      statusCode,
      isRetryable: statusCode === 429,
    })
  const repeated = (error: Error) =>
    new RetryError({
      message: `Last error: ${error.message}`,
      reason: 'maxRetriesExceeded',
      errors: [error],
    })
  const outOfTurns = new AgentRunError('the Claude agent ran out of turns (40) before answering')
  const unreadable = new NoObjectGeneratedError({
    response: { id: 'gen-1', timestamp: new Date(0), modelId: 'some/model' },
    usage: {
      inputTokens: 1,
      inputTokenDetails: { noCacheTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 },
      outputTokens: 1,
      outputTokenDetails: { textTokens: 1, reasoningTokens: 0 },
      totalTokens: 2,
    },
    finishReason: 'stop',
  })

  /** One section for each of them. */
  async function failureOf(...errors: Error[]): Promise<Error> {
    const reviewing = spyOn(llm, 'reviewChunk')
    for (const error of errors) reviewing.mockRejectedValueOnce(error)
    const ask = (_: Error, index: number) =>
      reviewChunkWithRetry(session(1), section(`${index}.ts`), '', createTokenTally())
    const outcomes = await Promise.all(errors.map(ask))
    try {
      resolveOutcome(outcomes)
    } catch (failure) {
      if (failure instanceof Error) return failure
    }
    throw new Error('the review went through')
  }
  const failingWith = async (error: Error) => (await failureOf(error, error)).message

  test('once, however many sections it was', async () => {
    expect(await failingWith(timeout)).toBe(
      'all 2 diff sections failed to review: the model did not answer in time',
    )
  })

  test('and nothing else, when there was only one', async () => {
    expect((await failureOf(timeout)).message).toBe('the model did not answer in time')
  })

  test('for a quota that is used up', async () => {
    expect(await failingWith(repeated(refusal(429)))).toBe(
      "all 2 diff sections failed to review: the model's provider takes no more requests for now, or its quota is used up (429)",
    )
  })

  test('for a request the provider refuses, without the words it used', async () => {
    const said = await failingWith(refusal(403))
    expect(said).toContain("the model's provider refused the request (403)")
    expect(said).not.toContain('sk-live')
  })

  test('for an agent that ran out of turns', async () => {
    expect(await failingWith(outOfTurns)).toEndWith(
      ': the Claude agent ran out of turns (40) before answering',
    )
  })

  test('for anything else, only that it broke', async () => {
    expect(await failingWith(new Error('400 bad key sk-live-1234'))).toEndWith(
      ': something broke on the server',
    )
  })

  test('and does not start over for answers that came, were paid for and are of no use', async () => {
    expect(retryDelayFor(await failureOf(unreadable, outOfTurns), 0)).toBeUndefined()
  })

  test('but does when a section got no answer', async () => {
    expect(retryDelayFor(await failureOf(unreadable, timeout), 0)).toBeDefined()
  })
})

describe('a change that was read before is said to be', () => {
  const files = ['a.ts', 'b.ts', 'c.ts', 'd.ts', 'e.ts', 'f.ts', 'g.ts']
  const said = (again: string[], isWhole = true, settled = 0) =>
    sameChangeAs('in 0123456', { again, isWhole, settled })

  test('not read again, only while that is so', () => {
    expect(said([])).toBe(
      'The same change as in 0123456, so it was not read again; that review still stands.',
    )
    expect(said([], false)).toBe(
      'The same change as in 0123456. For the rest that review still stands.',
    )
  })

  test('read again in part, with the first of these files by name', () => {
    const start = 'The same change as in 0123456, with'
    const end = 'For the rest that review still stands.'
    expect(said(['a.ts'])).toBe(
      `${start} 1 file read again that the base branch changed as well: \`a.ts\`. ${end}`,
    )
    expect(said(files)).toBe(
      `${start} 7 files read again that the base branch changed as well: \`a.ts\`, \`b.ts\`, \`c.ts\`, \`d.ts\`, \`e.ts\` and 2 more. ${end}`,
    )
  })

  test('with names that can neither mark up nor ping', () => {
    expect(said(['src/`@acme/team`.ts'])).toContain(' as well: `src/@acme/team.ts`. For the rest')
  })

  test('settled in what the base branch brought a fix for', () => {
    expect(said([], true, 1)).toEndWith('still stands, but one blocker of it is settled.')
    expect(said(['a.ts'], true, 2)).toEndWith('still stands, but 2 blockers of it are settled.')
  })
})
