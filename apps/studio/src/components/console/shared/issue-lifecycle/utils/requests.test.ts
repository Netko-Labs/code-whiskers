import { describe, expect, test } from 'bun:test'
import type { WhiskersIssue } from '@/integrations/whiskers'
import { HOUR_MS } from '@/shared/format-date'
import { ARCHIVE_GROUPS, SNOOZE_OPTIONS } from '../values'
import {
  applyAction,
  archiveSpecFor,
  assignRequests,
  lifecycleRequests,
  restoreRequests,
} from './requests'

const NOW = new Date('2026-10-04T12:00:00.000Z')

function issue(id: string, overrides: Partial<WhiskersIssue> = {}): WhiskersIssue {
  return {
    id,
    projectId: 'p1',
    fingerprint: id,
    title: `Issue ${id}`,
    level: 'error',
    status: 'unresolved',
    eventCount: 40,
    userCount: 7,
    firstSeen: new Date('2026-09-01T00:00:00.000Z'),
    lastSeen: new Date('2026-10-04T11:00:00.000Z'),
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

const OPTIONS = [...SNOOZE_OPTIONS, ...ARCHIVE_GROUPS.flatMap((group) => group.options)]

function option(id: string) {
  const found = OPTIONS.find((o) => o.id === id)
  if (!found) throw new Error(`no archive option ${id}`)
  return found.choice
}

describe('archive and snooze menus → request body', () => {
  test('forever sends no target', () => {
    expect(archiveSpecFor(option('forever'), NOW)).toEqual({ mode: 'forever' })
  })

  test('a duration becomes an absolute deadline', () => {
    expect(archiveSpecFor(option('2h'), NOW)).toEqual({
      mode: 'until',
      until: new Date(NOW.getTime() + 2 * HOUR_MS).toISOString(),
    })
  })

  test('event and user thresholds send the count still to come', () => {
    expect(archiveSpecFor(option('e1000'), NOW)).toEqual({ mode: 'events', count: 1000 })
    expect(archiveSpecFor(option('u100'), NOW)).toEqual({ mode: 'users', count: 100 })
  })

  test('every option maps to a body the contract accepts', () => {
    for (const { choice } of OPTIONS) {
      const spec = archiveSpecFor(choice, NOW)
      expect(['forever', 'until', 'events', 'users']).toContain(spec.mode)
      if ('count' in spec) expect(spec.count).toBeGreaterThan(0)
    }
  })
})

describe('lifecycleRequests', () => {
  test('groups issues by project scope', () => {
    const requests = lifecycleRequests(
      [issue('a'), issue('b', { projectId: 'p2' }), issue('c')],
      { kind: 'resolve', mode: 'next_release' },
      NOW,
    )
    expect(requests).toEqual([
      {
        scope: 'project:p1',
        issueIds: ['a', 'c'],
        status: 'resolved',
        resolve: { mode: 'next_release' },
      },
      {
        scope: 'project:p2',
        issueIds: ['b'],
        status: 'resolved',
        resolve: { mode: 'next_release' },
      },
    ])
  })

  test('unresolve sends only the status', () => {
    expect(lifecycleRequests([issue('a')], { kind: 'unresolve' }, NOW)).toEqual([
      { scope: 'project:p1', issueIds: ['a'], status: 'unresolved' },
    ])
  })
})

describe('a selection larger than one request', () => {
  const many = Array.from({ length: 250 }, (_, index) => issue(`i${index}`))

  test('a project is split into requests studio accepts, and no issue is left out', () => {
    const requests = lifecycleRequests(
      [...many, issue('other', { projectId: 'p2' })],
      { kind: 'archive', choice: { kind: 'forever' } },
      NOW,
    )
    expect(requests.map((request) => request.issueIds.length)).toEqual([100, 100, 50, 1])
    expect(requests.flatMap((request) => request.issueIds)).toEqual([
      ...many.map((row) => row.id),
      'other',
    ])
    expect(requests.every((request) => request.status === 'archived')).toBe(true)
  })

  test('assigning splits the same way, one assignee per request', () => {
    const requests = assignRequests([
      ...many.map((row) => ({ issue: row, assigneeUserId: 'mina' })),
      { issue: issue('back'), assigneeUserId: null },
    ])
    expect(
      requests.map(({ assigneeUserId, issueIds }) => [assigneeUserId, issueIds.length]),
    ).toEqual([
      ['mina', 100],
      ['mina', 100],
      ['mina', 50],
      [null, 1],
    ])
    expect(requests[0]?.scope).toBe('project:p1')
  })
})

describe('restoreRequests (undo)', () => {
  const held = (issueId: string, patch: object = {}) => ({
    issueId,
    resolvedAt: null,
    resolvedInRelease: null,
    archiveUntilEvents: null,
    archiveUntilUsers: null,
    ...patch,
  })

  test('puts each issue back the way it was, from when it was decided', () => {
    const until = new Date('2026-10-05T00:00:00.000Z')
    const resolvedAt = new Date('2026-10-01T08:00:00.000Z')
    const requests = restoreRequests([
      issue('open'),
      issue('next', { status: 'resolved', resolvedAt, resolvedInRelease: 'v1.2.0' }),
      issue('timed', { status: 'archived', archivedUntil: until }),
      issue('counted', { status: 'archived', archiveUntilEvents: 140 }),
    ])
    expect(requests).toEqual([
      { scope: 'project:p1', issueIds: ['open'], status: 'unresolved' },
      {
        scope: 'project:p1',
        issueIds: ['next'],
        status: 'resolved',
        resolve: { mode: 'next_release' },
        restore: [
          held('next', { resolvedAt: resolvedAt.toISOString(), resolvedInRelease: 'v1.2.0' }),
        ],
      },
      {
        scope: 'project:p1',
        issueIds: ['timed'],
        status: 'archived',
        archive: { mode: 'until', until: until.toISOString() },
        restore: [held('timed')],
      },
      {
        scope: 'project:p1',
        issueIds: ['counted'],
        status: 'archived',
        archive: { mode: 'events', count: 100 },
        restore: [held('counted', { archiveUntilEvents: 140 })],
      },
    ])
  })

  test('issues resolved at different times still go back in one request', () => {
    const resolved = (id: string, day: number) =>
      issue(id, { status: 'resolved', resolvedAt: new Date(Date.UTC(2026, 8, day)) })
    const [request, ...others] = restoreRequests([resolved('a', 1), resolved('b', 2)])
    expect(others).toEqual([])
    expect(request?.restore?.map(({ issueId, resolvedAt }) => [issueId, resolvedAt])).toEqual([
      ['a', '2026-09-01T00:00:00.000Z'],
      ['b', '2026-09-02T00:00:00.000Z'],
    ])
  })
})

describe('applyAction (optimistic row)', () => {
  test('resolving in the next release waits on the latest release and drops how it came back', () => {
    const next = applyAction(
      issue('a', { badges: ['regressed', 'returned', 'spiking'] }),
      { kind: 'resolve', mode: 'next_release' },
      NOW,
    )
    expect(next.status).toBe('resolved')
    expect(next.resolvedInRelease).toBe('v1.2.0')
    expect(next.badges).toEqual(['spiking'])
  })

  test('archiving by events sets the target total', () => {
    const next = applyAction(issue('a'), { kind: 'archive', choice: option('e100') }, NOW)
    expect(next.status).toBe('archived')
    expect(next.archiveUntilEvents).toBe(140)
    expect(next.archivedUntil).toBeNull()
  })

  test('unresolving clears every lifecycle field', () => {
    const next = applyAction(
      issue('a', { status: 'archived', archiveUntilUsers: 20 }),
      { kind: 'unresolve' },
      NOW,
    )
    expect(next.status).toBe('unresolved')
    expect(next.archiveUntilUsers).toBeNull()
  })
})
