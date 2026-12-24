import { describe, expect, test } from 'bun:test'
import type { IssueBadge } from '@/integrations/whiskers'
import type { CountSource, SourceStatus } from '../../shared/console-data'
import type { ConsoleItem } from '../../shared/console-model'
import { navCountsOf } from './nav-counts'

const item = (id: string, patch: Partial<ConsoleItem>) =>
  ({ id, at: new Date(), severity: 'critical', triage: null, ...patch }) as ConsoleItem

const error = (id: string, ...badges: IssueBadge[]) =>
  item(id, { kind: 'error', issue: { status: 'unresolved', badges } as ConsoleItem['issue'] })

const ITEMS = [
  error('issue:back', 'regressed'),
  error('issue:old'),
  item('review:1', { kind: 'review', badge: 'FAILED' }),
]

/** What the sidebar shows when these lists gave no answer and the rest did. */
function counts(patch: Partial<Record<CountSource, SourceStatus>> = {}, isCut = false) {
  const names = ['issues', 'reviews', 'logs', 'alerts', 'decisions', 'projects', 'viewer'] as const
  const sources = Object.fromEntries(
    names.map((name) => [
      name,
      { status: patch[name] ?? 'ready', answeredAt: 1, isCut: isCut && name === 'issues' },
    ]),
  ) as Parameters<typeof navCountsOf>[0]['sources']
  return navCountsOf({
    items: ITEMS,
    sources,
    records: new Map(),
    viewerId: 'me',
    unresolvedTotal: 1_480,
  })
}

describe('navCountsOf', () => {
  test('everything answered: Issues is all there are, not the ones that were read', () => {
    expect(counts()).toEqual({
      'bucket:inbox': '2',
      'bucket:assigned': '',
      'bucket:snoozed': '',
      'section:pull-requests': '1',
      'section:issues': '1,480',
      'section:regressions': '1',
    })
  })

  test('more issues than were read: the inbox has at least these, the rest is still exact', () => {
    const shown = counts({}, true)
    expect(shown['bucket:inbox']).toBe('2+')
    expect(shown['bucket:assigned']).toBe('')
    expect(shown['section:issues']).toBe('1,480')
  })

  test('the inbox adds up four lists, so with one of them out it has no number', () => {
    for (const status of ['pending', 'missing', 'refused'] as const) {
      const shown = counts({ logs: status })
      expect(shown['bucket:inbox']).toBeUndefined()
      expect(shown['section:issues']).toBe('1,480')
      expect(shown['section:pull-requests']).toBe('1')
    }
  })

  test('without the decisions nobody knows what is assigned, snoozed or done', () => {
    expect(Object.keys(counts({ decisions: 'missing' }))).toEqual([
      'section:pull-requests',
      'section:regressions',
    ])
    expect(counts({ viewer: 'pending' })['bucket:assigned']).toBeUndefined()
  })

  test('an answer that could not be refreshed still counts', () => {
    expect(counts({ issues: 'stale' })['bucket:inbox']).toBe('2')
  })
})
