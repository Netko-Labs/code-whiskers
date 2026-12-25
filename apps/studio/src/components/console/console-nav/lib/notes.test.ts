import { describe, expect, test } from 'bun:test'
import type { AlertRule } from '@/integrations/alerts-api'
import type { TriageRecord } from '@/integrations/studio-api'
import type { WhiskersIssue, WhiskersReview } from '@/integrations/whiskers'
import {
  alertToConsoleItem,
  issueToConsoleItem,
  logPatternToConsoleItem,
  reviewToConsoleItem,
  triageKey,
} from '../../shared/console-data'
import type { ConsoleItem } from '../../shared/console-model'
import type { Bell, Note, NoteReader } from './types'
import { bellFrom, gapText, moreText, quietText } from './utils'
import { MAX_NOTIFICATIONS, OWN_NOTIFICATIONS, QUIET_BELL, QUIET_BELL_CUT } from './values'

const NOW = new Date('2026-10-05T12:00:00.000Z')
const HOUR = 60 * 60 * 1000
const ago = (hours: number) => new Date(NOW.getTime() - hours * HOUR)
const ME = 'mina'
const READER = { viewerId: ME, orgLogin: null }

const issue = (patch: Partial<WhiskersIssue> = {}) =>
  issueToConsoleItem(
    {
      id: 'issue-1',
      projectId: '1',
      title: 'TypeError: cart is undefined',
      level: 'error',
      status: 'unresolved',
      eventCount: 4,
      firstSeen: ago(3),
      lastSeen: ago(1),
      regressedAt: null,
      unarchivedAt: null,
      badges: ['new'],
      culprit: null,
      ...patch,
    } as WhiskersIssue,
    undefined,
  )

const review = (patch: Partial<WhiskersReview> = {}) =>
  reviewToConsoleItem({
    id: 'review-1',
    owner: 'acme',
    repo: 'web',
    prNumber: 12,
    headSha: 'abcdef1234',
    title: 'Fix the cart',
    status: 'completed',
    verdict: 'request_changes',
    summary: null,
    findingCount: 3,
    createdAt: ago(2),
    completedAt: ago(2),
    ...patch,
  } as WhiskersReview)

const logPattern = (lastHour: number) =>
  logPatternToConsoleItem(
    {
      hash: 'feedface',
      projectId: '1',
      service: 'api',
      pattern: 'timeout after <n> ms',
      count: 9,
      firstSeen: ago(5),
      lastSeen: ago(1),
      hourly: [8, lastHour],
      samples: [],
    },
    undefined,
  )

const alert = (lastFiredAt: Date) =>
  alertToConsoleItem({
    id: 'rule-1',
    name: 'Production issues',
    organization: 'acme',
    triggers: ['new_issue'],
    projectIds: [],
    state: 'firing',
    lastFiredAt,
  } as unknown as AlertRule)

function decided(item: ConsoleItem, patch: Partial<TriageRecord>): Map<string, TriageRecord> {
  if (!item.triage) throw new Error('this item cannot be triaged')
  const record: TriageRecord = {
    ...item.triage,
    status: 'open',
    assigneeUserId: null,
    snoozedUntil: null,
    note: null,
    updatedAt: NOW,
    ...patch,
  }
  return new Map([[triageKey(record), record]])
}

const NOTHING = new Map<string, TriageRecord>()

const notesFrom = (
  items: ConsoleItem[],
  records: Map<string, TriageRecord>,
  reader: NoteReader,
  now: Date,
) => bellFrom(items, records, reader, now).notes

describe('what the bell rings for', () => {
  test('the same as the inbox: a recurring error or a commented review is no news', () => {
    const quiet = [issue({ badges: [] }), review({ verdict: 'comment' }), logPattern(0)]
    expect(notesFrom(quiet, NOTHING, READER, NOW)).toEqual([])
    expect(notesFrom([issue(), review(), logPattern(1)], NOTHING, READER, NOW)).toHaveLength(3)
  })

  test('snoozed means not now, even for what is assigned to you', () => {
    const item = review()
    const snoozed = decided(item, {
      status: 'snoozed',
      snoozedUntil: ago(-5),
      assigneeUserId: ME,
    })
    expect(notesFrom([item], snoozed, READER, NOW)).toEqual([])
    const over = decided(item, { status: 'snoozed', snoozedUntil: ago(1), assigneeUserId: ME })
    expect(notesFrom([item], over, READER, NOW)).toHaveLength(1)
  })

  test('yours stays at the top however old it is; the rest is from the last week', () => {
    const mine = issue({ id: 'mine', badges: [], lastSeen: ago(24 * 30) })
    const items = [review(), issue({ id: 'old', lastSeen: ago(24 * 8) }), mine]
    const notes = notesFrom(items, decided(mine, { assigneeUserId: ME }), READER, NOW)
    expect(notes.map((note) => note.id)).toEqual([mine.id, 'acme/web#12'])
    expect(notes[0]?.reason).toStartWith('Assigned to you · ')
  })
})

describe('more than fits', () => {
  /** Old errors of mine that are no news to the inbox, and new ones that are. */
  const bellOf = (owned: number, broken: number) => {
    const mine = Array.from({ length: owned }, (_, i) =>
      issue({ id: `mine-${i}`, badges: [], lastSeen: ago(1) }),
    )
    const news = Array.from({ length: broken }, (_, i) =>
      issue({ id: `new-${i}`, lastSeen: ago(2 + i) }),
    )
    const records = new Map(mine.flatMap((item) => [...decided(item, { assigneeUserId: ME })]))
    const bell = bellFrom([...news, ...mine], records, READER, NOW)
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

  test('the inbox also holds what is too old to ring', () => {
    const items = [issue(), issue({ id: 'old', lastSeen: ago(24 * 8) })]
    const bell = bellFrom(items, NOTHING, READER, NOW)
    expect(bell).toMatchObject({ notes: [{ id: 'project:1/issue-1' }], moreInInbox: 1 })
  })
})

test('the workspace picked in the sidebar filters the bell as it does the inbox', () => {
  const items = [issue(), review(), review({ id: 'r2', owner: 'other', prNumber: 3 })]
  const notes = notesFrom(items, NOTHING, { viewerId: ME, orgLogin: 'Acme' }, NOW)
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

  test('what does not fit is counted, and is the least it can be when issues were cut short', () => {
    expect(moreText(bell(3, 0), true)).toBe('Open the inbox')
    expect(moreText(bell(10, 1204), false)).toBe('1,204 more in the inbox')
    expect(moreText(bell(10, 1204), true)).toBe('1,204+ more in the inbox')
  })

  test('nothing new is not nothing: what has waited longer is still said', () => {
    expect(quietText(bell(0, 0), false)).toBe(QUIET_BELL)
    expect(quietText(bell(0, 0), true)).toBe(QUIET_BELL_CUT)
    expect(quietText(bell(0, 2), false)).toBe('Nothing new in the last week.')
    expect(moreText(bell(0, 2), false)).toBe('2 older in the inbox')
  })
})

describe('where a notification leads', () => {
  test('to the page of the very item', () => {
    const items = [issue(), review(), alert(ago(1)), logPattern(1)]
    expect(notesFrom(items, NOTHING, READER, NOW).map((note) => note.target)).toEqual([
      { kind: 'issue', issueId: 'issue-1' },
      { kind: 'rule', ruleId: 'rule-1' },
      { kind: 'bucket', bucket: 'inbox', itemId: 'project:1/log:feedface' },
      { kind: 'review', reviewId: 'review-1' },
    ])
  })

  test('a quiet log pattern of yours is not in the inbox, so it opens where it is', () => {
    const item = logPattern(0)
    const [note] = notesFrom([item], decided(item, { assigneeUserId: ME }), READER, NOW)
    expect(note?.target).toEqual({ kind: 'bucket', bucket: 'assigned', itemId: item.id })
  })
})

describe('read marks', () => {
  const newsOf = (item: ConsoleItem) => notesFrom([item], NOTHING, READER, NOW)[0]?.news

  test('hold while nothing new happens to the item, and not after', () => {
    expect(newsOf(issue({ lastSeen: ago(0.5), eventCount: 90 }))).toEqual(newsOf(issue()))
    expect(newsOf(review({ id: 'review-2' }))).not.toEqual(newsOf(review()))
    expect(newsOf(alert(ago(1)))).not.toEqual(newsOf(alert(ago(2))))
    const regressed = (hours: number) => issue({ badges: ['regressed'], regressedAt: ago(hours) })
    expect(newsOf(regressed(1))).not.toEqual(newsOf(regressed(9)))
    const returned = (hours: number) => issue({ badges: ['returned'], unarchivedAt: ago(hours) })
    expect(newsOf(returned(1))).not.toEqual(newsOf(returned(9)))
  })
})

test('a commented review says how many findings once', () => {
  const item = review({ verdict: 'comment' })
  const [note] = notesFrom([item], decided(item, { assigneeUserId: ME }), READER, NOW)
  expect(note?.reason).toBe('Assigned to you · web · #12 · 3 findings')
})
