import { describe, expect, test } from 'bun:test'
import type { WhiskersIssue } from '@/integrations/whiskers'
import {
  assignFailureMessage,
  lifecycleFailureMessage,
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

  test('archiving for a while is called what the button says', () => {
    const snooze = (ms: number) =>
      lifecycleMessage({ kind: 'archive', choice: { kind: 'for', ms } }, [issue()])
    expect(snooze(2 * 3_600_000)).toBe('Snoozed TypeError: cannot read sessionId for 2 hours')
    expect(snooze(1)).toBe('Snoozed TypeError: cannot read sessionId for a while')
  })

  test('a named release stays as it is', () => {
    expect(shortRelease('api@4.18.2')).toBe('api@4.18.2')
  })
})

describe('failure messages', () => {
  test('a bulk change says how many of how many did not save', () => {
    expect(lifecycleFailureMessage(100, 150)).toBe(
      'Could not save 100 of 150 issues — they are back as before',
    )
    expect(assignFailureMessage(1, 3)).toBe('Could not assign 1 of 3 issues — it is back as before')
  })

  test('when nothing landed, all of them are counted and a single one is not', () => {
    expect(lifecycleFailureMessage(150, 150)).toBe(
      'Could not save 150 issues — they are back as before',
    )
    expect(assignFailureMessage(1, 1)).toBe('Could not assign the issue — nothing changed')
  })
})
