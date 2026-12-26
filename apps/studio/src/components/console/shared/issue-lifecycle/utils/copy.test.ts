import { describe, expect, test } from 'bun:test'
import { ResponseError } from '@/integrations/observability'
import type { WhiskersIssue } from '@/integrations/whiskers'
import {
  assignedMessage,
  changeOf,
  failureMessage,
  lifecycleMessage,
  shortRelease,
  stateNote,
} from './copy'

const NOW = new Date(2026, 9, 4, 9, 0)

function issue(overrides: Partial<WhiskersIssue> = {}): WhiskersIssue {
  return {
    id: 'a',
    projectId: 'p1',
    fingerprint: 'a',
    title: 'TypeError: cannot read sessionId',
    level: 'error',
    status: 'unresolved',
    eventCount: 40,
    userCount: 7,
    firstSeen: new Date(2026, 8, 1),
    lastSeen: new Date(2026, 9, 4, 8, 0),
    firstRelease: 'v1.0.0',
    lastRelease: 'v1.2.0',
    resolvedInRelease: null,
    resolvedAt: null,
    regressedAt: null,
    unarchivedAt: null,
    archivedUntil: null,
    archiveUntilEvents: null,
    archiveUntilUsers: null,
    badges: [],
    trend: [],
    culprit: null,
    ...overrides,
  }
}

describe('stateNote', () => {
  test('an open issue needs no words, however new it is', () => {
    expect(stateNote(issue(), NOW)).toBeNull()
    expect(stateNote(issue({ badges: ['new'] }), NOW)).toBeNull()
  })

  test('a comeback outranks a spike and says when', () => {
    const back = issue({
      badges: ['new', 'spiking', 'regressed'],
      regressedAt: new Date(2026, 9, 4, 2, 0),
    })
    expect(stateNote(back, NOW)).toBe('came back 7h ago')
    expect(stateNote(issue({ badges: ['spiking'] }), NOW)).toBe('spiking')
  })

  test('one back from the archive says so, and when', () => {
    const back = issue({
      badges: ['regressed', 'returned', 'spiking'],
      regressedAt: new Date(2026, 9, 1),
      unarchivedAt: new Date(2026, 9, 4, 6, 0),
    })
    expect(stateNote(back, NOW)).toBe('back from the archive 3h ago')
  })

  test('an archived issue says what it waits for', () => {
    const archived = (overrides: Partial<WhiskersIssue>) =>
      stateNote(issue({ status: 'archived', ...overrides }), NOW)
    expect(archived({ archiveUntilEvents: 55 })).toBe('archived until 15 more events')
    expect(archived({ archiveUntilUsers: 8 })).toBe('archived until 1 more user')
    expect(archived({ archivedUntil: new Date(2026, 9, 4, 14, 30) })).toBe('snoozed until 14:30')
    expect(archived({ archivedUntil: new Date(2026, 9, 21, 14, 30) })).toBe('snoozed until Oct 21')
    expect(archived({})).toBe('archived forever')
  })

  test('a resolved issue says when, or which release it waits for', () => {
    expect(
      stateNote(issue({ status: 'resolved', resolvedAt: new Date(2026, 9, 2, 9, 0) }), NOW),
    ).toBe('resolved 2d ago')
    expect(stateNote(issue({ status: 'resolved', resolvedAt: NOW }), NOW)).toBe('resolved just now')
    expect(
      stateNote(issue({ status: 'resolved', resolvedInRelease: 'a1b2c3d4e5f60718293a' }), NOW),
    ).toBe('resolved in the release after a1b2c3d')
  })
})

describe('lifecycle copy', () => {
  test('one issue is named, many are counted', () => {
    expect(lifecycleMessage({ kind: 'resolve', mode: 'now' }, [issue()])).toBe(
      'Resolved TypeError: cannot read sessionId',
    )
    expect(
      lifecycleMessage({ kind: 'archive', choice: { kind: 'events', count: 100 } }, [
        issue(),
        issue({ id: 'b' }),
      ]),
    ).toBe('Archived 2 issues until 100 more events')
  })

  test('an issue without a release has none to wait for, and the toast says what happened instead', () => {
    const resolve = (...releases: (string | null)[]) =>
      lifecycleMessage(
        { kind: 'resolve', mode: 'next_release' },
        releases.map((lastRelease, id) => issue({ id: String(id), lastRelease })),
      )
    expect(resolve('web@1')).toBe('Resolved TypeError: cannot read sessionId in the next release')
    expect(resolve(null)).toBe(
      'Resolved TypeError: cannot read sessionId — its events carry no release to wait for',
    )
    expect(resolve(null, null)).toBe(
      'Resolved 2 issues — their events carry no release to wait for',
    )
    expect(resolve('web@1', null, 'web@2')).toBe(
      'Resolved 3 issues in the next release, 1 of them now — its events carry no release to wait for',
    )
  })

  test('archiving for a while is called what the button says', () => {
    const snooze = (ms: number) =>
      lifecycleMessage({ kind: 'archive', choice: { kind: 'for', ms } }, [issue()])
    expect(snooze(2 * 3_600_000)).toBe('Snoozed TypeError: cannot read sessionId for 2 hours')
    expect(snooze(1)).toBe('Snoozed TypeError: cannot read sessionId for a while')
  })

  test('a release named by its commit reads like git, also behind a name', () => {
    const sha = '6942f5ff270008da1787e2b21b7594fc590a43bf'
    expect(shortRelease(sha)).toBe('6942f5f')
    expect(shortRelease(`web@${sha}`)).toBe('web@6942f5f')
    expect(shortRelease(`shop@1.0.0+${sha}`)).toBe('shop@1.0.0+6942f5f')
  })

  test('any other stays whole: two deploys of a day would read the same without their time', () => {
    for (const release of ['api@4.18.2', '20261226101500', 'web@20261226113000', '1.4.0+beta']) {
      expect(shortRelease(release)).toBe(release)
    }
  })
})

describe('failure messages', () => {
  const error = new ResponseError('your organization is paused', 403)
  const issues = (count: number) => Array.from({ length: count }, () => issue())

  test('a bulk change says what was not done to how many of how many, and why', () => {
    expect(failureMessage('resolved', { failed: 100, issues: issues(150), error })).toBe(
      '100 of 150 issues were not resolved: your organization is paused.',
    )
    expect(failureMessage('assigned', { failed: 1, issues: issues(3), error })).toBe(
      '1 of 3 issues was not assigned: your organization is paused.',
    )
  })

  test('when nothing landed, all of them are counted and a single one is named', () => {
    expect(failureMessage('archived', { failed: 150, issues: issues(150), error })).toBe(
      '150 issues were not archived: your organization is paused.',
    )
    expect(failureMessage('put back', { failed: 1, issues: issues(1), error })).toBe(
      'TypeError: cannot read sessionId was not put back: your organization is paused.',
    )
  })

  test('a snooze that failed is not called an archive', () => {
    expect(changeOf({ kind: 'archive', choice: { kind: 'for', ms: 1 } })).toBe('snoozed')
    expect(changeOf({ kind: 'archive', choice: { kind: 'forever' } })).toBe('archived')
  })
})

test('handing over names the issue, or says how many', () => {
  const teo = { name: 'Teo Varga' }
  expect(assignedMessage([issue()], teo)).toBe(
    'Assigned TypeError: cannot read sessionId to Teo Varga',
  )
  expect(assignedMessage([issue(), issue()], teo)).toBe('Assigned 2 issues to Teo Varga')
  expect(assignedMessage([issue()], null)).toBe('Unassigned TypeError: cannot read sessionId')
})
