import { describe, expect, test } from 'bun:test'
import type { WhiskersReview } from '@/integrations/whiskers'
import { answered, finding, pull, review } from '../../review-fixtures'
import { handoverReason, listedFacts, standingReview, threadFacts } from './standing'

const never = () => false
const unfinished = { verdict: null, loopVerdict: null, completedAt: null } as const

describe('standingReview', () => {
  test('a push on its way outranks the last verdict, an attempt at an older commit does not', () => {
    const done = review('a', 1)
    const waiting = review('b', 2, { ...unfinished, status: 'pending' })
    const failed = review('c', 3, { ...unfinished, status: 'failed' })
    expect(standingReview([done, waiting], 'b000000')?.id).toBe('b')
    expect(standingReview([done, failed], 'a000000')?.id).toBe('a')
    expect(standingReview([done, failed], 'c000000')?.id).toBe('c')
    expect(standingReview([done, failed], null)?.id).toBe('c')
    expect(standingReview([], null)).toBeNull()
  })
})

describe('listedFacts', () => {
  const standingOf = (extra: Parameters<typeof pull>[0]) => listedFacts(pull(extra)).standing
  const last = (extra: Partial<WhiskersReview>) => {
    const latest = review('b', 2, extra)
    return { latest, settled: latest.status === 'completed' ? latest : null }
  }

  test('GitHub has the last word, then the push on its way, then the verdict', () => {
    expect(standingOf({ state: 'merged', ...last({}) })).toBe('merged')
    expect(standingOf(last({ ...unfinished, status: 'running' }))).toBe('reading')
    expect(standingOf(last({ ...unfinished, status: 'pending' }))).toBe('queued')
    expect(standingOf(last({ ...unfinished, status: 'failed' }))).toBe('failed')
    expect(standingOf(last({ loopVerdict: 'needs_human' }))).toBe('needs_human')
    expect(standingOf(last({ loopVerdict: null, verdict: 'approve' }))).toBe('mergeable')
  })

  test('a verdict on an older commit says nothing about the newest push', () => {
    const approved = last({ loopVerdict: 'mergeable' })
    expect(standingOf({ headSha: 'b000000', ...approved })).toBe('mergeable')
    expect(standingOf({ headSha: 'c000000', ...approved })).toBe('unread')
    expect(standingOf({ band: 'unread', ...approved })).toBe('unread')
    expect(standingOf(last({ ...unfinished, status: 'superseded' }))).toBe('unread')
    expect(standingOf({})).toBe('unread')
  })

  test('nor does one against another base branch, as far as the review names one', () => {
    const readAgainst = (baseRef?: string | null) =>
      standingOf({ baseRef: 'release', ...last({ loopVerdict: 'mergeable', baseRef }) })
    expect(readAgainst('main')).toBe('unread')
    expect(readAgainst('release')).toBe('mergeable')
    expect(readAgainst(null)).toBe('mergeable')
    expect(readAgainst()).toBe('mergeable')
  })

  test('counts what is still open, and what there was to fix over all rounds', () => {
    const counts = { critical: 1, high: 1, medium: 2, low: 1 }
    const listed = last({ loopVerdict: 'blocked', findingsBySeverity: counts, round: 3 })
    expect(listedFacts(pull({ ...listed, open: { ...counts, high: 0 }, raised: 4 }))).toMatchObject(
      {
        toFix: 1,
        critical: 1,
        suggestions: 3,
        raised: 4,
        round: 3,
      },
    )
    expect(listedFacts(pull(listed))).toMatchObject({ toFix: 2, raised: 2 })
  })
})

describe('threadFacts', () => {
  const pushes = [
    review('b', 2, { loopVerdict: 'blocked', fixedSinceLastRound: ['wf_1'] }),
    review('a', 1, { loopVerdict: 'blocked' }),
  ]
  const findings = [
    finding('a', 'Race in retry loop', { fingerprint: 'wf_1' }),
    finding('a', 'Card numbers are logged', { fingerprint: 'wf_2', severity: 'critical' }),
    finding('b', 'Card numbers are logged', { fingerprint: 'wf_2', severity: 'critical' }),
    finding('b', 'Name the constant', { fingerprint: 'wf_3', severity: 'low' }),
  ]

  test('each finding counts once over all rounds', () => {
    expect(threadFacts({ pushes, findings }, never)).toMatchObject({
      standing: 'blocked',
      toFix: 1,
      critical: 1,
      raised: 2,
      suggestions: 1,
    })
  })

  test('one dismissed here is dealt with, and one brought back takes the word ready off', () => {
    const thread = { pushes, findings }
    expect(threadFacts(thread, ({ fingerprint }) => fingerprint === 'wf_2')?.toFix).toBe(0)
    const approved = { ...pushes[0], loopVerdict: 'mergeable' } as WhiskersReview
    expect(threadFacts({ pushes: [approved], findings }, never)?.standing).toBe('blocked')
  })

  test('one answered on GitHub is dealt with, and still one of those there were', () => {
    const approved = review('a', 1, { loopVerdict: 'mergeable', verdict: 'approve' })
    const race = answered(finding('a', 'Race in retry loop', { fingerprint: 'wf_1' }))
    expect(threadFacts({ pushes: [approved], findings: [race] }, never)).toMatchObject({
      standing: 'mergeable',
      toFix: 0,
      raised: 1,
    })
  })

  test('without a row of its own the pull request stands as its newest review says', () => {
    const pullRequest = { state: 'merged', isDraft: false, closedAt: null, mergedAt: null } as const
    expect(
      threadFacts({ pushes: [review('a', 1, { pullRequest })], findings: [] }, never),
    ).toMatchObject({ standing: 'merged' })
    expect(threadFacts({ pushes: [], findings: [] }, never)).toBeNull()
  })
})

test('why it went to a person: something unread, five rounds, or two that changed nothing', () => {
  expect(handoverReason({ toFix: 0, round: 1 })).toBe('unread')
  expect(handoverReason({ toFix: 2, round: 5 })).toBe('round_limit')
  expect(handoverReason({ toFix: 2, round: 3 })).toBe('stalled')
})
