import { describe, expect, test } from 'bun:test'
import type { Finding, Review } from '@code-whiskers/whiskers-domain'
import { answeredLast, rowsBeforeRound } from './history'

const OTP = 'wf_0000aa'
const RATE = 'wf_0000bb'

type Past = {
  round: number
  baseRef?: string | null
  open: string[]
  suggested?: string[]
  answered?: string[]
  fixed?: string[]
  withdrawn?: string[]
}

/** The reviews of a pull request, oldest first, with what each left open and what it settled. */
function historyOf(...past: Past[]) {
  const reviews = past.map((one, at) => ({
    id: String(at),
    round: one.round,
    baseRef: one.baseRef === undefined ? 'main' : one.baseRef,
    answered: (one.answered ?? []).map((fingerprint) => ({ fingerprint })),
    fixedSinceLastRound: one.fixed ?? [],
    withdrawnSinceLastRound: one.withdrawn ?? [],
  })) as Review[]
  const findings = past.flatMap(({ open, suggested = [] }, at) =>
    [...open, ...suggested].map((fingerprint) => ({
      reviewId: String(at),
      fingerprint,
      severity: open.includes(fingerprint) ? 'high' : 'low',
    })),
  ) as Finding[]
  return { reviews, findings }
}
const before = (round: number, ...past: Past[]) =>
  rowsBeforeRound(historyOf(...past), round).map(({ fingerprint }) => fingerprint)

const FIRST = { round: 1, open: [OTP] }
const SECOND = { round: 2, open: [OTP] }

test('what the round before left behind is told from its last review', () => {
  expect(before(3, FIRST, SECOND)).toEqual([OTP])
  expect(before(3, FIRST, { round: 2, open: [] }, { round: 2, open: [OTP, RATE] })).toEqual([
    OTP,
    RATE,
  ])
  expect(before(1)).toEqual([])
})

test('nothing of it counts when some was settled in between and came back', () => {
  const settled = { open: [], fixed: [OTP] }
  // By an earlier review of this round, by the round before, and one round earlier.
  expect(before(3, FIRST, SECOND, { round: 3, ...settled })).toEqual([])
  expect(before(3, FIRST, { round: 2, ...settled }, SECOND)).toEqual([])
  expect(before(4, FIRST, { round: 2, ...settled }, { round: 3, open: [OTP, RATE] })).toEqual([])
  expect(before(3, FIRST, SECOND, { round: 3, open: [], withdrawn: [OTP] })).toEqual([])
})

test('what was settled longer ago, or is still settled, changes nothing', () => {
  const back = [2, 3, 4].map((round) => ({ round, open: [OTP] }))
  expect(before(5, { round: 1, open: [] }, { ...FIRST, fixed: [OTP] }, ...back)).toEqual([OTP])
  expect(before(3, { round: 1, open: [OTP, RATE] }, { ...SECOND, fixed: [RATE] })).toEqual([OTP])
})

describe('what left the rounds without being settled on one', () => {
  const left = (...past: Past[]) =>
    answeredLast(historyOf(...past)).map(({ fingerprint }) => fingerprint)
  const empty = { round: 2, open: [] }

  test('is what was answered, and a blocker that no later round names', () => {
    expect(left({ round: 1, open: [], answered: [OTP] })).toEqual([OTP])
    expect(left({ round: 1, open: [RATE], answered: [OTP] }, empty)).toEqual([OTP, RATE])
    expect(left({ round: 1, open: [], answered: [OTP] }, { ...empty, answered: [OTP] })).toEqual([
      OTP,
    ])
  })

  test('not what the last round has open, nor a suggestion that an earlier one had', () => {
    expect(left(FIRST)).toEqual([])
    expect(left({ round: 1, open: [], suggested: [OTP] }, empty)).toEqual([])
    expect(left({ round: 1, open: [], suggested: [OTP], answered: [OTP] }, empty)).toEqual([])
  })

  test('nor what an older version let go of without a word', () => {
    expect(left(FIRST, { ...empty, baseRef: null })).toEqual([])
    expect(left(FIRST, { ...empty, baseRef: null }, { ...empty, round: 3 })).toEqual([])
    expect(left(FIRST, empty, { ...empty, round: 3, baseRef: null })).toEqual([OTP])
  })

  test.each<[string, Partial<Past>]>([
    ['has it open', { open: [OTP] }],
    ['named it as fixed', { fixed: [OTP] }],
    ['withdrew it', { withdrawn: [OTP] }],
  ])('nor what a later round %s', (_, later) => {
    expect(left(FIRST, { ...empty, ...later })).toEqual([])
    expect(left({ round: 1, open: [], answered: [OTP] }, { ...empty, ...later })).toEqual([])
  })
})
