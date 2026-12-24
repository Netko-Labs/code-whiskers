import { describe, expect, test } from 'bun:test'
import type { WhiskersIssue, WhiskersReview } from '@/integrations/whiskers'
import type { ConsoleItem } from '../../console-model'
import { issueToConsoleItem, reasonOf, reviewToConsoleItem } from './items'

const AT = new Date('2026-10-05T12:00:00.000Z')

const issue = (patch: Partial<WhiskersIssue>) =>
  reasonOf(
    issueToConsoleItem(
      {
        id: 'i',
        projectId: '1',
        lastSeen: AT,
        level: 'error',
        eventCount: 19,
        badges: [],
        ...patch,
      } as WhiskersIssue,
      undefined,
    ),
  )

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
    expect(issue({ badges: ['new', 'regressed'] })).toBe('Regressed · 19 events')
    expect(issue({ badges: ['new', 'spiking'] })).toBe('Spiking · 19 events')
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
    expect(reasonOf(alert)).toBe('Alert firing · 20 errors in 10m')
  })

  test('a review still reading has found nothing yet, which is not "no findings"', () => {
    expect(review({ status: 'running', verdict: null, findingCount: 0 })).toBe(
      '#7 · still reviewing',
    )
  })
})
