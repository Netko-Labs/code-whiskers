import { expect, test } from 'bun:test'
import { UNLISTED_FILES } from '@code-whiskers/studio-domain'
import {
  filesReadAgain,
  hadSomethingToRead,
  hasUnopenedFiles,
  isInterrupted,
  isPartialReview,
  isPushReadToo,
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
    nothingNewSince: (sha: string, settled?: number, again?: string[]) => string
    withReadAgain: (summary: string, again: string[]) => string
  } = await import(`${WORKER}/service/src/review/outcome.ts`)
  const readBy = (say: (again: string[]) => string) =>
    [0, 1, 1_234].map((files) => {
      const summary = say(Array(files).fill('a.ts'))
      return [filesReadAgain({ summary }), isPushReadToo({ summary })]
    })
  const alone = [
    [1, false],
    [1_234, false],
  ]
  for (const where of ['in aaaaaaa', 'on the old base branch']) {
    const said = readBy((again) => worker.sameChangeAs(where, { again, isWhole: true, settled: 0 }))
    expect(said).toEqual([[0, false], ...alone])
  }
  const nothingNew = readBy((again) => worker.nothingNewSince('aaaaaaa', 0, again))
  expect(nothingNew).toEqual([[null, false], ...alone])
  expect(readBy((again) => worker.withReadAgain('Rounds once.', again))).toEqual([
    [null, false],
    [1, true],
    [1_234, true],
  ])
})

test('the files GitHub does not list go by the name the worker gives them', async () => {
  const worker: { isUnlistedRest: (file: string) => boolean } = await import(
    `${WORKER}/service/src/review/files-diff.ts`
  )
  expect(worker.isUnlistedRest(UNLISTED_FILES)).toBe(true)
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

test('a review of nothing that anybody reads, or of a part, is understood', async () => {
  const worker: {
    ALL_LEFT_OUT: string
    nothingNewSince: (sha: string, settled?: number, again?: string[]) => string
    resolveOutcome: (asked: [], tooLong?: object[]) => { review: { summary: string } }
  } = await import(`${WORKER}/service/src/review/outcome.ts`)
  const tooLong = worker.resolveOutcome([], [{ file: 'src/big.ts', sections: 3 }]).review.summary
  for (const summary of [
    worker.ALL_LEFT_OUT,
    worker.nothingNewSince('aaaaaaa'),
    worker.resolveOutcome([]).review.summary,
    `Partial review — 3 of 3 sections could not be reviewed.\n${tooLong}`,
  ]) {
    expect([summary, hadSomethingToRead({ summary })]).toEqual([summary, false])
  }
  const summary = worker.nothingNewSince('aaaaaaa', 0, ['src/rates.ts'])
  expect(hadSomethingToRead({ summary })).toBe(true)

  const remarks: { LEFT_OUT: string; TAKEN_FOR_OUTPUT: string } = await import(
    `${WORKER}/service/src/review/pipeline/constants.ts`
  )
  for (const remark of [remarks.LEFT_OUT, remarks.TAKEN_FOR_OUTPUT]) {
    expect(hasUnopenedFiles({ remarks: [`${remark}\`src/rates.ts\`.`] })).toBe(true)
  }
})
