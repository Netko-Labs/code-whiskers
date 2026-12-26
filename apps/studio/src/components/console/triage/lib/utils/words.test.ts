import { describe, expect, test } from 'bun:test'
import {
  issueRow,
  itemOf,
  patternRow,
  pullRow,
  reviewRow,
  ruleRow,
} from '../../../shared/console-fixtures'
import type { ConsoleItem, TriageStatus } from '../../../shared/console-model'
import { itemPage } from './page'
import {
  backMessage,
  countText,
  dayNote,
  doneMessage,
  goneNote,
  hourColumns,
  isClosedSince,
  lastChangeOf,
  logLines,
  returnsWhen,
  rowLine,
  standingOf,
} from './words'

const NOW = new Date('2026-12-24T12:00:00.000Z')
const minutes = (count: number) => new Date(NOW.getTime() + count * 60_000)

const ISSUE = itemOf({
  waiting: [issueRow({ badges: ['regressed'], regressedRelease: 'checkout@4.12.1' })],
})
const PULL = itemOf({ pulls: [pullRow()] })
const LOG = itemOf({ patterns: [patternRow({ hourly: [3, 14] })] })
const RULE = itemOf({ rules: [ruleRow()] })
const MERGED = itemOf({ pulls: [pullRow({ state: 'merged' })] })

const entry = (item: ConsoleItem, patch: Partial<TriageStatus> = {}) => ({
  item,
  status: {
    done: false,
    snoozedUntil: null,
    assigneeUserId: null,
    decidedAt: null,
    decidedBy: null,
    ...patch,
  },
})
const MINA = { userId: 'u-mina', name: 'Mina Sato', image: null }
const doneByMina = { done: true, decidedAt: minutes(-60), decidedBy: MINA }

describe('the second line of a row', () => {
  test('while it waits: why it is here, then where', () => {
    expect(rowLine(entry(ISSUE), 'me')).toBe('Came back in checkout@4.12.1 · 19 events · project 1')
    expect(rowLine(entry(LOG), 'me')).toBe('14 log lines this hour · checkout-api')
  })

  test('snoozed says until when', () => {
    const line = rowLine(entry(PULL, { snoozedUntil: minutes(24 * 60) }), 'me', NOW)
    expect(line).toMatch(/^Snoozed until .+ · web#7$/)
  })

  test('done says by whom, and in which way an issue was', () => {
    expect(rowLine(entry(PULL, doneByMina), 'me')).toBe('Done by Mina Sato · web#7')
    expect(rowLine(entry(PULL, doneByMina), 'u-mina')).toBe('Done by you · web#7')
    const resolved = itemOf({ held: [issueRow({ status: 'resolved' })] })
    const archived = itemOf({ held: [issueRow({ status: 'archived' })] })
    expect(rowLine(entry(resolved, doneByMina), 'me')).toStartWith('Resolved by Mina Sato · ')
    expect(rowLine(entry(archived, doneByMina), 'me')).toStartWith('Archived by Mina Sato · ')
  })

  test('a decision nobody signed is not signed for them', () => {
    expect(rowLine(entry(PULL, { done: true }), 'me')).toBe('Done · web#7')
  })

  test('merged since is worth more than the way back', () => {
    expect(rowLine(entry(MERGED, doneByMina), 'me')).toBe(
      'Done by Mina Sato · web#7 · merged since',
    )
  })
})

describe('what was decided, in the pane', () => {
  test('nothing while it is open', () => {
    expect(standingOf(entry(PULL), 'me', NOW)).toBeNull()
  })

  test('by whom, when, and what brings it back', () => {
    expect(standingOf(entry(PULL, doneByMina), 'me', NOW)).toBe(
      'Done by Mina Sato, 1h ago. It returns when Whiskers reviews the pull request again.',
    )
    expect(standingOf(entry(MERGED, doneByMina), 'me', NOW)).toBe(
      'Done by Mina Sato, 1h ago. It was merged since.',
    )
    const snoozed = { snoozedUntil: minutes(24 * 60), decidedBy: MINA }
    expect(standingOf(entry(LOG, snoozed), 'u-mina', NOW)).toMatch(/^Snoozed until .+ by you\.$/)
  })

  test('each kind comes back for its own reason', () => {
    expect(returnsWhen(LOG)).toBe('It returns when it is logged again.')
    expect(isClosedSince(MERGED)).toBe(true)
    expect(isClosedSince(PULL)).toBe(false)
    expect(isClosedSince(LOG)).toBe(false)
  })

  test('back is only "in the inbox" when it will be there', () => {
    expect(backMessage(PULL)).toBe('#7 is back in the inbox')
    const quiet = itemOf({ pulls: [pullRow({ band: 'ready' })] })
    expect(backMessage(quiet)).toStartWith('#7 is no longer put away.')
  })
})

test('decisions about what is gone are counted, one of them as one', () => {
  expect(goneNote(0)).toBeNull()
  expect(goneNote(1)).toBe(
    'One more decision was about something closed, deleted or no longer logged.',
  )
  expect(goneNote(12)).toStartWith('12 more decisions were')
})

describe('since yesterday', () => {
  const totals = {
    events: 0,
    newIssues: 0,
    regressions: 0,
    reviews: 0,
    blockingReviews: 0,
    failedReviews: 0,
    unresolved: 0,
  }

  test('only what the worker counted, and nothing until it did', () => {
    expect(dayNote(undefined)).toBeNull()
    expect(dayNote(totals)).toBe('Nothing came in since yesterday.')
    expect(dayNote({ ...totals, events: 1240, reviews: 1, deployCount: 3 })).toBe(
      'Since yesterday: 1,240 errors, 1 review, and 3 deploys.',
    )
  })
})

describe('a log pattern', () => {
  test('says how often lately, then in the day', () => {
    const lines = (hourly: number[]) => logLines(patternRow({ hourly }))
    expect(lines([3, 14])).toBe('14 lines in the last hour, 17 in the last 24.')
    expect(lines([3, 0])).toBe('None in the last hour, 3 in the last 24.')
  })

  test('its hours count back from now', () => {
    expect(hourColumns([5, 0, 1]).map(({ label }) => label)).toEqual([
      '2 to 3 hours ago: 5 lines',
      '1 to 2 hours ago: 0 lines',
      'Last hour: 1 line',
    ])
  })
})

test('enter opens the page of the very thing', () => {
  expect(itemPage(ISSUE)).toMatchObject({ params: { issueId: 'issue-1' } })
  expect(itemPage(PULL)).toMatchObject({ params: { reviewId: 'review-1' } })
  expect(itemPage(RULE)).toMatchObject({ params: { ruleId: 'rule-1' } })
  expect(itemPage(LOG)).toMatchObject({
    to: '/console/live-logs',
    search: { service: 'checkout-api' },
  })
  const running = itemOf({
    pulls: [pullRow({ latest: reviewRow({ id: 'r9', status: 'running' }) })],
  })
  expect(itemPage(running)).toMatchObject({ params: { reviewId: 'r9' } })
})

describe('countText', () => {
  const said = (total: number | null, isDone = false, isFloor = false) =>
    countText({ counts: { kinds: {}, total, isFloor }, isDone })

  test('the least it can be is not said as all there is', () => {
    expect(said(1204)).toBe('1,204')
    expect(said(143, false, true)).toBe('143+')
    expect(said(3, true)).toBe('3 done in the last 7 days')
  })

  test('none is said by the page, and unknown by nobody', () => {
    for (const isDone of [false, true]) {
      expect(said(0, isDone)).toBeNull()
      expect(said(null, isDone)).toBeNull()
    }
  })
})

test('what was done with it last is what a press that came too late is told', () => {
  const words = (patch: Partial<TriageStatus>) => lastChangeOf(entry(PULL, patch).status)
  expect(words({ done: true })).toBe('marked done')
  expect(words({ snoozedUntil: minutes(30) })).toBe('snoozed')
  expect(words({})).toBe('moved back')
})

test('a message says of what, because the next item is open by then', () => {
  expect(doneMessage(PULL)).toBe(
    '#7 is done. It returns when Whiskers reviews the pull request again.',
  )
  expect(doneMessage(LOG)).toMatch(/^Log \w+ is done\. It returns when it is logged again\.$/)
  expect(backMessage(LOG)).toMatch(/^Log \w+ is back in the inbox$/)
})
