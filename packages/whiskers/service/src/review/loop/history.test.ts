import { expect, test } from 'bun:test'
import type { Finding, Review } from '@code-whiskers/whiskers-domain'
import { rowsBeforeRound } from './history'

const OTP = 'wf_0000aa'
const RATE = 'wf_0000bb'

type Past = { round: number; open: string[]; fixed?: string[]; withdrawn?: string[] }

/** The reviews of a pull request, oldest first, with what each left open and what it settled. */
function historyOf(...past: Past[]) {
  const reviews = past.map(({ round, fixed = [], withdrawn = [] }, at) => ({
    id: String(at),
    round,
    fixedSinceLastRound: fixed,
    withdrawnSinceLastRound: withdrawn,
  })) as Review[]
  const findings = past.flatMap(({ open }, at) =>
    open.map((fingerprint) => ({ reviewId: String(at), fingerprint })),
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
