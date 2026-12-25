import { describe, expect, test } from 'bun:test'
import type { WhiskersReview } from '@/integrations/whiskers'
import { finding, review } from '../../review-fixtures'
import { findingsAsOf, groupByFile, isSameFinding, newFindingCount } from './findings'

const never = () => false

const asOf = (
  pushes: WhiskersReview[],
  findings: ReturnType<typeof finding>[],
  isDismissed: Parameters<typeof findingsAsOf>[3] = never,
) => findingsAsOf(pushes, findings, pushes[0] as WhiskersReview, isDismissed)

describe('isSameFinding', () => {
  test('rewordings in the same file match, other files do not', () => {
    const a = finding('a', 'Float arithmetic on money amounts')
    expect(isSameFinding(a, finding('b', 'Money amounts use float arithmetic'))).toBe(true)
    expect(isSameFinding(a, finding('b', 'Float arithmetic on money', { file: 'x.ts' }))).toBe(
      false,
    )
    expect(isSameFinding(a, finding('b', 'Missing null check'))).toBe(false)
  })

  test('the id the worker gave decides, whatever the two are called', () => {
    const a = finding('a', 'Unchecked refund total', { fingerprint: 'wf_1' })
    const reworded = { file: 'src/refund.ts', fingerprint: 'wf_1' }
    expect(isSameFinding(a, finding('b', 'Refund can exceed the order', reworded))).toBe(true)
    expect(isSameFinding(a, finding('b', a.title, { fingerprint: 'wf_2' }))).toBe(false)
    expect(isSameFinding(a, finding('b', a.title))).toBe(true)
  })
})

describe('findingsAsOf', () => {
  test('a push settles what it names; a blocker it neither has nor names, a person answered', () => {
    const pushes = [
      review('c', 3, {
        diffScope: 'delta',
        fixedSinceLastRound: [],
        withdrawnSinceLastRound: ['wf_2'],
      }),
      review('b', 2, { diffScope: 'delta', fixedSinceLastRound: ['wf_1'] }),
      review('a', 1),
    ]
    const entries = asOf(pushes, [
      finding('a', 'Race in retry loop', { fingerprint: 'wf_1' }),
      finding('a', 'Unchecked refund total', { fingerprint: 'wf_2' }),
      finding('a', 'Leaks the session token', { fingerprint: 'wf_3' }),
      finding('b', 'Leaks the session token', { fingerprint: 'wf_3' }),
      finding('a', 'Name the constant', { fingerprint: 'wf_4', severity: 'low' }),
    ])
    expect(
      entries.map(({ finding: { title }, status, settledBy }) => [title, status, settledBy?.id]),
    ).toEqual([
      ['Leaks the session token', 'answered', 'c'],
      ['Race in retry loop', 'fixed', 'b'],
      ['Unchecked refund total', 'answered', 'c'],
      ['Name the constant', 'outdated', 'b'],
    ])
  })

  test('a full read settles what it dropped; a delta or a partial read vouches for nothing', () => {
    const old = finding('a', 'Race in retry loop')
    const partial = 'Partial review — 2 of 9 sections could not be reviewed.\nok'
    const after = (extra: Partial<WhiskersReview>) =>
      asOf([review('b', 2, extra), review('a', 1)], [old])[0]?.status
    expect(after({})).toBe('fixed')
    expect(after({ diffScope: 'delta' })).toBe('outdated')
    expect(after({ summary: partial })).toBe('outdated')
  })

  test('a worker that names nothing carries blockers along: one the next push lacks is fixed', () => {
    const delta = { diffScope: 'delta' } as const
    const entries = asOf(
      [review('c', 3, delta), review('b', 2, delta), review('a', 1)],
      [
        finding('a', 'The first item is free', { fingerprint: 'wf_1' }),
        finding('a', 'The tax replaces the total', { fingerprint: 'wf_2', severity: 'medium' }),
      ],
    )
    expect(entries.map(({ status, settledBy }) => [status, settledBy?.id])).toEqual([
      ['fixed', 'b'],
      ['outdated', 'b'],
    ])
  })

  test('a finding raised again is listed once and open; one dismissed here is answered', () => {
    const pushes = [review('b', 2), review('a', 1)]
    const findings = [
      finding('a', 'Unchecked refund total'),
      finding('b', 'Refund total unchecked'),
    ]
    expect(asOf(pushes, findings)).toMatchObject([
      { status: 'open', isDismissed: false, reportedBy: { id: 'b' } },
    ])
    expect(asOf(pushes, findings, ({ title }) => title.startsWith('Refund'))).toMatchObject([
      { status: 'answered', isDismissed: true },
    ])
  })
})

test('new findings are the ones the previous push did not raise', () => {
  const findings = [
    finding('a', 'Unchecked refund'),
    finding('b', 'Refund unchecked'),
    finding('b', 'New one'),
  ]
  expect(newFindingCount(review('b', 2), review('a', 1), findings)).toBe(1)
  expect(newFindingCount(review('a', 1), undefined, findings)).toBe(1)
})

test('files come by their worst finding, findings by severity and then by line', () => {
  const entries = [
    finding('a', 'x', { file: 'b.ts', severity: 'low' }),
    finding('a', 'y', { file: 'a.ts', severity: 'critical', line: 90 }),
    finding('a', 'z', { file: 'a.ts', severity: 'critical', line: 4 }),
  ].map((entry) => ({
    finding: entry,
    status: 'open' as const,
    isDismissed: false,
    reportedBy: review('a', 1),
    settledBy: null,
  }))
  const groups = groupByFile(entries)
  expect(groups.map(({ file }) => file)).toEqual(['a.ts', 'b.ts'])
  expect(groups[0]?.findings.map((entry) => entry.finding.title)).toEqual(['z', 'y'])
})
