import { expect, test } from 'bun:test'
import {
  filesReadAgain,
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

test('a summary that says how much of the same change was read again is understood', async () => {
  const worker: {
    sameChangeAs: (where: string, look: object) => string
    nothingNewSince: (sha: string) => string
  } = await import(`${WORKER}/service/src/review/outcome.ts`)
  const said = (where: string, files: number) =>
    worker.sameChangeAs(where, { again: Array(files).fill('a.ts'), isWhole: true, settled: 0 })
  for (const where of ['in aaaaaaa', 'on the old base branch']) {
    const counts = [0, 1, 1_234].map((files) => filesReadAgain({ summary: said(where, files) }))
    expect(counts).toEqual([0, 1, 1_234])
  }
  expect(filesReadAgain({ summary: worker.nothingNewSince('aaaaaaa') })).toBeNull()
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
