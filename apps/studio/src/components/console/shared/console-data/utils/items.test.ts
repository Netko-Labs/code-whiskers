import { describe, expect, test } from 'bun:test'
import type { WhiskersIssue, WhiskersReview } from '@/integrations/whiskers'
import type { ConsoleItem } from '../../console-model'
import { issueToConsoleItem, logPatternToConsoleItem, reasonOf, reviewToConsoleItem } from './items'

const AT = new Date('2026-10-05T12:00:00.000Z')

const issueItem = (patch: Partial<WhiskersIssue>) =>
  issueToConsoleItem(
    {
      id: 'i',
      projectId: '1',
      status: 'unresolved',
      lastSeen: AT,
      level: 'error',
      eventCount: 19,
      badges: [],
      ...patch,
    } as WhiskersIssue,
    undefined,
  )

const issue = (patch: Partial<WhiskersIssue>) => reasonOf(issueItem(patch))

const review = (patch: Partial<WhiskersReview>) =>
  reasonOf(
    reviewToConsoleItem({
      id: 'r',
      owner: 'acme',
      repo: 'web',
      prNumber: 7,
      headSha: 'a'.repeat(40),
      status: 'completed',
      verdict: 'comment',
      findingCount: 2,
      createdAt: AT,
      completedAt: AT,
      ...patch,
    } as WhiskersReview),
  )

describe('reasonOf', () => {
  test('an issue gives its loudest reason once, whatever order the worker sent them in', () => {
    expect(issue({ badges: ['new', 'regressed'] })).toBe('regressed · 19 events')
    expect(issue({ badges: ['new', 'spiking'] })).toBe('spiking · 19 events')
    expect(issue({ badges: [], eventCount: 1 })).toBe('1 event')
  })

  test('a review says its outcome once', () => {
    expect(review({ verdict: 'request_changes' })).toBe('#7 · changes requested · 2 findings')
    expect(review({ findingCount: 1 })).toBe('#7 · 1 finding')
    expect(review({ verdict: 'approve', findingCount: 0 })).toBe('#7 · no findings')
    expect(review({ status: 'failed', verdict: null, findingCount: 0 })).toBe('#7 · review failed')
  })

  test('an alert says it is firing, not only that it is an alert', () => {
    const alert = { kind: 'alert', subtitle: '20 errors in 10m' } as ConsoleItem
    expect(reasonOf(alert)).toBe('alert firing · 20 errors in 10m')
  })

  test('a review still reading has found nothing yet, which is not "no findings"', () => {
    expect(review({ status: 'running', verdict: null, findingCount: 0 })).toBe(
      '#7 · still reviewing',
    )
    expect(review({ status: 'pending', verdict: null, findingCount: 0 })).toBe(
      '#7 · waiting for its turn',
    )
  })
})

test('an issue is as severe as its level, and a level nobody knows is a warning', () => {
  const severityAt = (level: string) => issueItem({ level }).severity
  expect(['fatal', 'info'].map(severityAt)).toEqual(['critical', 'info'])
  expect(['notice', 'constructor'].map(severityAt)).toEqual(['warning', 'warning'])
})

test('a log shape is read out with how many lines have it, one included', () => {
  const at = new Date(2026, 9, 5, 14)
  const read = (hourly: number[]) =>
    logPatternToConsoleItem(
      {
        hash: 'a1b2c3d4',
        projectId: '7',
        service: 'checkout-api',
        pattern: 'charge <id> timed out',
        count: hourly.reduce((total, count) => total + count, 0),
        firstSeen: at,
        lastSeen: at,
        hourly,
        samples: [],
      },
      undefined,
    ).read
  expect(read([1])).toBe('1 error line of this shape from checkout-api, 1 in the last hour.')
  expect(read([1_200, 3])).toBe(
    '1,203 error lines of this shape from checkout-api, 3 in the last hour.',
  )
})
