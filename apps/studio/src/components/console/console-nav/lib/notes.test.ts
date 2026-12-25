import { describe, expect, test } from 'bun:test'
import type { TriageRecord } from '@/integrations/studio-api'
import type { WhiskersIssue, WhiskersPullRequest, WhiskersReview } from '@/integrations/whiskers'
import {
  issueRow,
  itemOf,
  patternRow,
  pullRow,
  recordsOf,
  reviewRow,
  ruleRow,
  triageRecord,
} from '../../shared/console-fixtures'
import type { ConsoleItem } from '../../shared/console-model'
import { resolveScope, UNSCOPED } from '../../shared/console-scope'
import type { Bell, Note, NoteReader } from './types'
import { bellFrom, gapText, moreText, quietText } from './utils'
import { MAX_NOTIFICATIONS, OWN_NOTIFICATIONS, QUIET_BELL } from './values'

const NOW = new Date('2026-10-05T12:00:00.000Z')
const HOUR = 60 * 60 * 1000
const ago = (hours: number) => new Date(NOW.getTime() - hours * HOUR)
const ME = 'mina'
const READER: NoteReader = { viewerId: ME, scope: UNSCOPED, unread: 0 }

const issue = (patch: Partial<WhiskersIssue> = {}) => {
  const row = issueRow({ eventCount: 4, firstSeen: ago(3), lastSeen: ago(1), ...patch })
  return itemOf(row.badges.length > 0 ? { waiting: [row] } : { held: [row] })
}

const pull = (patch: Partial<WhiskersPullRequest> = {}, review: Partial<WhiskersReview> = {}) => {
  const findingsBySeverity = { critical: 1, high: 2, medium: 0, low: 0 }
  const latest = reviewRow({
    findingsBySeverity,
    createdAt: ago(2),
    completedAt: ago(2),
    ...review,
  })
  return itemOf({ pulls: [pullRow({ number: 12, latest, ...patch })] })
}

const logPattern = (lastHour: number) =>
  itemOf({ patterns: [patternRow({ hourly: [8, lastHour], lastSeen: ago(1) })] })

const alert = (lastFiredAt: Date) => itemOf({ rules: [ruleRow({ lastFiredAt })] })

const decided = (item: ConsoleItem, patch: Partial<TriageRecord>) =>
  recordsOf(triageRecord({ ...item.triage, updatedAt: NOW, ...patch }))

const NOTHING = new Map<string, TriageRecord>()

const notesFrom = (items: ConsoleItem[], records = NOTHING, reader = READER) =>
  bellFrom(items, records, reader, NOW).notes

describe('what the bell rings for', () => {
  test('the same as the inbox: what waits for no one is no news', () => {
    const quiet = [issue({ badges: [] }), pull({ band: 'in_loop' }), logPattern(0)]
    expect(notesFrom(quiet)).toEqual([])
    expect(notesFrom([issue(), pull(), logPattern(1)])).toHaveLength(3)
  })

  test('snoozed means not now, even for what is assigned to you', () => {
    const item = pull()
    const snoozed = (snoozedUntil: Date) =>
      decided(item, { status: 'snoozed', snoozedUntil, assigneeUserId: ME })
    expect(notesFrom([item], snoozed(ago(-5)))).toEqual([])
    expect(notesFrom([item], snoozed(ago(1)))).toHaveLength(1)
  })

  test('yours stays at the top however old it is; the rest is from the last week', () => {
    const mine = issue({ id: 'mine', badges: [], lastSeen: ago(24 * 30) })
    const items = [pull(), issue({ id: 'old', lastSeen: ago(24 * 8) }), mine]
    const notes = notesFrom(items, decided(mine, { assigneeUserId: ME }))
    expect(notes.map((note) => note.id)).toEqual([mine.id, 'acme/web#12'])
    expect(notes[0]?.reason).toStartWith('Assigned to you · ')
  })
})

describe('more than fits', () => {
  /** Old errors of mine that are no news to the inbox, and new ones that are. */
  const bellOf = (owned: number, broken: number, unread = 0) => {
    const mine = Array.from({ length: owned }, (_, i) =>
      issue({ id: `mine-${i}`, badges: [], lastSeen: ago(1) }),
    )
    const news = Array.from({ length: broken }, (_, i) =>
      issue({ id: `new-${i}`, lastSeen: ago(2 + i) }),
    )
    const records = new Map(mine.flatMap((item) => [...decided(item, { assigneeUserId: ME })]))
    const bell = bellFrom([...news, ...mine], records, { ...READER, unread }, NOW)
    const own = bell.notes.filter((note) => note.reason.startsWith('Assigned to you')).length
    return { ...bell, own, others: bell.notes.length - own }
  }

  test('however much is yours, what just broke still rings', () => {
    expect(bellOf(30, 1)).toMatchObject({ own: MAX_NOTIFICATIONS - 1, others: 1 })
    expect(bellOf(30, 30)).toMatchObject({
      own: OWN_NOTIFICATIONS,
      others: MAX_NOTIFICATIONS - OWN_NOTIFICATIONS,
    })
    expect(bellOf(30, 30).notes[OWN_NOTIFICATIONS]?.id).toBe('project:1/new-0')
    expect(bellOf(2, 30)).toMatchObject({ own: 2, others: MAX_NOTIFICATIONS - 2 })
    expect(bellOf(30, 0)).toMatchObject({ own: MAX_NOTIFICATIONS, others: 0 })
  })

  test('each number leads where that many more are', () => {
    expect(bellOf(30, 1)).toMatchObject({ moreInInbox: 0, moreAssigned: 21 })
    expect(bellOf(2, 30)).toMatchObject({ moreInInbox: 22, moreAssigned: 0 })
  })

  test('issues that wait but were not read are among them', () => {
    expect(bellOf(0, 3, 40)).toMatchObject({ others: 3, moreInInbox: 40 })
  })

  test('the inbox also holds what is too old to ring', () => {
    const items = [issue(), issue({ id: 'old', lastSeen: ago(24 * 8) })]
    const bell = bellFrom(items, NOTHING, READER, NOW)
    expect(bell).toMatchObject({ notes: [{ id: 'project:1/issue-1' }], moreInInbox: 1 })
  })
})

test('the organization picked in the sidebar filters the bell as it does the inbox', () => {
  const projects = [{ id: '1', repository: 'acme/web' }]
  const items = [
    issue(),
    issue({ id: 'issue-2', projectId: '2' }),
    pull(),
    pull({ owner: 'other', number: 3 }),
  ]
  const reader = { ...READER, scope: resolveScope(null, projects as never, 'Acme') }
  const notes = notesFrom(items, NOTHING, reader)
  expect(notes.map((note) => note.id)).toEqual(['project:1/issue-1', 'acme/web#12'])
})

describe('what the bell could not read', () => {
  test('is named, alerts too, so quiet is only said when everything was read', () => {
    expect(gapText([])).toBeNull()
    expect(gapText(['alerts'])).toBe('Alerts did not load, so something may be missing here.')
    expect(gapText(['issues', 'reviews', 'logs', 'decisions'])).toBe(
      'Whiskers is not answering, so something may be missing here.',
    )
  })

  test('without knowing who you are, what is yours is not at the top', () => {
    expect(gapText(['viewer'])).toBe('Your account did not load, so something may be missing here.')
  })

  test('without the decisions, what was snoozed may ring again', () => {
    expect(gapText(['decisions'])).toBe(
      'Decisions did not load, so done and snoozed items may be back here.',
    )
  })
})

describe('the words around the notes', () => {
  const bell = (notes: number, moreInInbox: number): Bell => ({
    notes: Array.from({ length: notes }) as Note[],
    moreInInbox,
    moreAssigned: 0,
  })

  test('what does not fit is counted, and is the least it can be when a list was cut short', () => {
    expect(moreText(bell(3, 0), true)).toBe('Open the inbox')
    expect(moreText(bell(10, 1204), false)).toBe('1,204 more in the inbox')
    expect(moreText(bell(10, 1204), true)).toBe('1,204+ more in the inbox')
  })

  test('nothing new is not nothing: what has waited longer is still said', () => {
    expect(quietText(bell(0, 0), null)).toBe(QUIET_BELL)
    expect(quietText(bell(0, 2), null)).toBe('Nothing new in the last week.')
    expect(moreText(bell(0, 2), false)).toBe('2 older in the inbox')
  })

  test('a list that goes on may hold something, and the bell says which', () => {
    expect(quietText(bell(0, 0), 'Older ones are under Logs.')).toBe(
      'Nothing recent needs you. Older ones are under Logs.',
    )
  })
})

describe('where a notification leads', () => {
  test('to the page of the very item', () => {
    const items = [issue(), pull(), alert(ago(1)), logPattern(1)]
    expect(notesFrom(items).map((note) => note.target)).toEqual([
      { kind: 'issue', issueId: 'issue-1' },
      { kind: 'rule', ruleId: 'rule-1' },
      { kind: 'bucket', bucket: 'inbox', itemId: 'project:1/log:feedface01' },
      { kind: 'review', reviewId: 'review-1' },
    ])
  })

  test('a quiet log pattern of yours is not in the inbox, so it opens where it is', () => {
    const item = logPattern(0)
    const [note] = notesFrom([item], decided(item, { assigneeUserId: ME }))
    expect(note?.target).toEqual({ kind: 'bucket', bucket: 'assigned', itemId: item.id })
  })
})

describe('read marks', () => {
  const newsOf = (item: ConsoleItem) => notesFrom([item])[0]?.news

  test('hold while nothing new happens to the item, and not after', () => {
    expect(newsOf(issue({ lastSeen: ago(0.5), eventCount: 90 }))).toEqual(newsOf(issue()))
    expect(newsOf(pull({}, { id: 'review-2' }))).not.toEqual(newsOf(pull()))
    expect(newsOf(alert(ago(1)))).not.toEqual(newsOf(alert(ago(2))))
    const regressed = (hours: number) => issue({ badges: ['regressed'], regressedAt: ago(hours) })
    expect(newsOf(regressed(1))).not.toEqual(newsOf(regressed(9)))
    const returned = (hours: number) => issue({ badges: ['returned'], unarchivedAt: ago(hours) })
    expect(newsOf(returned(1))).not.toEqual(newsOf(returned(9)))
  })
})

test('one line says why it is here and which one it is', () => {
  const item = pull()
  const [note] = notesFrom([item], decided(item, { assigneeUserId: ME }))
  expect(note?.reason).toBe('Assigned to you · 3 to fix, 1 critical · web#12')
})
