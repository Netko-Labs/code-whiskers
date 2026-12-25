import { expect, test } from 'bun:test'
import {
  isInterrupted,
  isPartialReview,
  ROUND_LIMIT,
  unreadFilesOf,
} from '@/components/console/code-review/shared/review-model'
import { roundRing } from '@/components/console/shared/ring-state'

const WORKER = `${import.meta.dir}/../../../packages/whiskers`

test('a pull request gets as many rounds as the worker gives it', async () => {
  const worker: unknown = await import(`${WORKER}/service/src/review/loop/constants.ts`)
  expect(worker).toMatchObject({ MAX_ROUNDS: ROUND_LIMIT })
})

test('a verdict has the same name on GitHub, in an alert and in the console', async () => {
  const verdicts = ['mergeable', 'needs_changes', 'blocked', 'needs_human'] as const
  const names = verdicts.map((loopVerdict) => [
    loopVerdict,
    roundRing({ status: 'completed', verdict: null, loopVerdict }).label,
  ])
  const worker: unknown = await import(`${WORKER}/service/src/review/render/constants.ts`)
  expect(worker).toMatchObject({ LOOP_HEADLINE: Object.fromEntries(names) })
})

test('a summary that says it was cut short, or what it left out, is understood', async () => {
  const words: { INTERRUPTED_PREFIX: string } = await import(
    `${WORKER}/domain/src/values/review.ts`
  )
  expect(isInterrupted({ summary: `${words.INTERRUPTED_PREFIX}: it stopped.` })).toBe(true)

  const worker: { partialSummary: (summary: string, coverage: object) => string } = await import(
    `${WORKER}/service/src/review/coverage.ts`
  )
  const summary = worker.partialSummary('Counts in cents.', {
    reviewed: 1,
    total: 3,
    unread: [
      { file: 'src/big.ts', reason: 'too_long' },
      { file: 'src/api.ts', reason: 'failed' },
    ],
  })
  expect(isPartialReview(summary)).toBe(true)
  expect(unreadFilesOf({ summary })).toEqual([
    { file: 'src/big.ts', reason: 'too_long' },
    { file: 'src/api.ts', reason: 'no_answer' },
  ])
})
