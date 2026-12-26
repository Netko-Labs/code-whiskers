import { describe, expect, test } from 'bun:test'
import type { TriageActivity } from '@/integrations/studio-api'
import { issueRow } from '../../console-fixtures'
import { issueRing } from '../../ring-state'
import { activityView, newestFirst, withUnposted } from './utils'

const NOW = new Date('2026-12-24T10:00:00Z')
const TWO_DAYS_AGO = new Date('2026-12-22T10:00:00Z')

describe('activityView', () => {
  const entry = (overrides: Partial<TriageActivity>): TriageActivity => ({
    id: '1',
    kind: 'resolved',
    actorUserId: 'u1',
    actorName: 'Ana',
    actorImage: null,
    data: null,
    body: null,
    createdAt: NOW,
    ...overrides,
  })

  test('a person resolving in the next release, with the release it waits on', () => {
    const view = activityView(
      entry({ data: { mode: 'next_release', release: 'a1b2c3d4e5f6a7b8' } }),
    )
    expect(view).toMatchObject({
      who: 'Ana',
      ring: null,
      text: 'resolved this in the release after a1b2c3d',
    })
    expect(activityView(entry({ data: { mode: 'next_release' } })).text).toBe(
      'resolved this in the next release',
    )
  })

  test('assigning says who has it now, and taking it is not assigning it to oneself', () => {
    const assigned = (data: Record<string, unknown>) =>
      activityView(entry({ kind: 'assigned', data })).text
    expect(assigned({ assigneeUserId: 'u2', assigneeName: 'Teo' })).toBe('assigned this to Teo')
    expect(assigned({ assigneeUserId: 'u1', assigneeName: 'Ana' })).toBe('took this')
    expect(assigned({ assigneeUserId: null, assigneeName: null })).toBe('unassigned this')
  })

  test('what nobody did is Whiskers saying what it saw', () => {
    const view = activityView(
      entry({
        kind: 'regressed',
        actorUserId: null,
        actorName: null,
        data: { eventId: 'e1', release: 'v2.0.0' },
      }),
    )
    expect(view).toMatchObject({
      who: 'Whiskers',
      ring: { state: 'broken' },
      text: 'saw it again in v2.0.0',
    })
  })

  test('what brought an issue back has the ring the issue got by it', () => {
    const back = entry({ kind: 'unarchived', actorUserId: null, actorName: null })
    const issue = issueRow({ level: 'warning', badges: ['returned'] })
    expect(activityView(back, issue.level).ring).toEqual(issueRing(issue))
    expect(activityView(back, 'error').ring).toMatchObject({ state: 'open', tone: 'error' })
  })

  test('it says whether something happened or only the time of a snooze was over', () => {
    const back = (data: Record<string, unknown>) =>
      activityView(entry({ kind: 'unarchived', actorUserId: null, actorName: null, data })).text
    expect(back({ eventId: 'e1' })).toBe('brought it back: what it was archived for happened')
    expect(back({ eventId: null })).toBe('brought it back: the snooze was over')
  })

  test('someone who left is still not Whiskers', () => {
    expect(activityView(entry({ actorName: null }))).toMatchObject({
      who: 'Former member',
      ring: null,
    })
  })

  test('a comment carries its body; archiving says what it waits for', () => {
    const archived = (data: Record<string, unknown>) =>
      activityView(entry({ kind: 'archived', data })).text
    expect(activityView(entry({ kind: 'commented', body: 'on it' })).body).toBe('on it')
    expect(archived({ mode: 'events', count: 100 })).toBe('archived this until 100 more events')
    expect(archived({ mode: 'until', until: '2026-12-28T10:00:00Z' })).toStartWith(
      'snoozed this until Mon',
    )
  })

  test('a review or a log pattern is done, put off and taken back', () => {
    const said = (kind: string, data: Record<string, unknown> | null = null) =>
      activityView(entry({ kind, data })).text
    expect(said('done')).toBe('marked this as done')
    expect(said('snoozed', { until: '2026-12-28T10:00:00Z' })).toStartWith('snoozed this until Mon')
    expect(said('snoozed')).toBe('snoozed this')
    expect(said('moved_back')).toBe('moved this back to the inbox')
  })

  test('an issue that is still there while its deletion goes on says who deleted it', () => {
    expect(activityView(entry({ kind: 'deleted' }))).toMatchObject({
      who: 'Ana',
      text: 'deleted this',
    })
  })

  test('the newest entry comes first', () => {
    const entries = [entry({ id: 'old', createdAt: TWO_DAYS_AGO }), entry({ id: 'new' })]
    expect(newestFirst(entries).map(({ id }) => id)).toEqual(['new', 'old'])
  })
})

test('a comment that was not posted comes back without costing what was typed since', () => {
  expect(withUnposted('Seen on two more hosts.', undefined)).toBe('Seen on two more hosts.')
  expect(withUnposted('Seen on two more hosts.', ' ')).toBe('Seen on two more hosts.')
  expect(withUnposted('Seen on two more hosts.', 'Rolling back')).toBe(
    'Seen on two more hosts.\n\nRolling back',
  )
})
