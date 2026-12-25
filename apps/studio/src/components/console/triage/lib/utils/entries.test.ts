import { describe, expect, test } from 'bun:test'
import {
  issueRow,
  itemsOf,
  patternRow,
  pullRow,
  recordsOf,
  ruleRow,
  triageRecord,
} from '../../../shared/console-fixtures'
import type { TriageBucket } from '../../../shared/console-model'
import { resolveScope, UNSCOPED } from '../../../shared/console-scope'
import type { TriageEntry } from '../types'
import {
  bucketEntries,
  doneEntries,
  entriesOf,
  followEntry,
  matchesFilter,
  matchesWords,
  tabsOf,
} from './entries'

const NOW = new Date('2026-12-24T12:30:00.000Z')
const minutes = (count: number) => new Date(NOW.getTime() + count * 60_000)

const ITEMS = itemsOf({
  waiting: [issueRow({ id: 'new' })],
  held: [issueRow({ id: 'mine', badges: [] })],
  pulls: [pullRow({ number: 7 }), pullRow({ number: 8, band: 'in_loop' })],
  patterns: [patternRow()],
  rules: [ruleRow()],
})
const MINE = triageRecord({
  scope: 'project:1',
  itemKind: 'issue',
  itemRef: 'mine',
  assigneeUserId: 'me',
})
const snoozed = triageRecord({ status: 'snoozed', snoozedUntil: minutes(60), updatedAt: NOW })
const done = triageRecord({ status: 'archived', updatedAt: NOW, decidedByUserId: 'me' })

const idsIn = (bucket: TriageBucket, records = recordsOf(), now = NOW) =>
  bucketEntries(entriesOf(ITEMS, records, UNSCOPED, now), { bucket, viewerId: 'me' }).map(
    ({ item }) => item.id,
  )

describe('what each list holds', () => {
  test('the inbox: what waits for a person, whoever has it', () => {
    expect(idsIn('inbox').sort()).toEqual([
      'acme/web#7',
      'alert:rule-1',
      'project:1/log:feedface01',
      'project:1/new',
    ])
  })

  test('what is mine stays mine while nothing about it is new', () => {
    expect(idsIn('assigned', recordsOf(MINE))).toEqual(['project:1/mine'])
    expect(idsIn('inbox', recordsOf(MINE))).not.toContain('project:1/mine')
  })

  test('snoozed leaves the inbox until its time is up', () => {
    expect(idsIn('snoozed', recordsOf(snoozed))).toEqual(['acme/web#7'])
    expect(idsIn('inbox', recordsOf(snoozed))).not.toContain('acme/web#7')
    const over = minutes(61)
    expect(idsIn('snoozed', recordsOf(snoozed), over)).toEqual([])
    expect(idsIn('inbox', recordsOf(snoozed), over)).toContain('acme/web#7')
  })

  test('done is in none of them', () => {
    for (const bucket of ['inbox', 'assigned', 'snoozed'] as const) {
      expect(idsIn(bucket, recordsOf({ ...done, assigneeUserId: 'me' }))).not.toContain(
        'acme/web#7',
      )
    }
  })

  test('a repository keeps its own, and a rule that watches its whole organization', () => {
    const all = entriesOf(ITEMS, recordsOf(), resolveScope('acme/web', []), NOW)
    const entries = bucketEntries(all, { bucket: 'inbox', viewerId: 'me' })
    expect(entries.map(({ item }) => item.id)).toEqual(['acme/web#7', 'alert:rule-1'])
  })
})

describe('what was done', () => {
  const doneIn = (bucket: TriageBucket, records: Parameters<typeof recordsOf>) =>
    doneEntries(entriesOf(ITEMS, recordsOf(...records), UNSCOPED, NOW), {
      bucket,
      viewerId: 'me',
    }).map(({ item }) => item.id)
  const logDone = triageRecord({
    scope: 'project:1',
    itemKind: 'log',
    itemRef: 'feedface01',
    status: 'archived',
    updatedAt: minutes(5),
  })

  test('the last decision comes first, whenever the thing itself last moved', () => {
    expect(doneIn('inbox', [done, logDone])).toEqual(['project:1/log:feedface01', 'acme/web#7'])
  })

  test('what moved again after the decision is back in the inbox, not done', () => {
    expect(doneIn('inbox', [{ ...done, updatedAt: minutes(-60) }])).toEqual([])
  })

  test('under "Assigned to me" only what is mine', () => {
    expect(doneIn('assigned', [{ ...done, assigneeUserId: 'me' }, logDone])).toEqual(['acme/web#7'])
  })
})

describe('one whose row is gone', () => {
  const entryOf = (records: Parameters<typeof recordsOf>, rows: Parameters<typeof itemsOf>[0]) =>
    entriesOf(itemsOf(rows), recordsOf(...records), UNSCOPED, NOW)[0] as TriageEntry
  const pull = (...records: Parameters<typeof recordsOf>) =>
    entryOf(records, { pulls: [pullRow()] })
  const isDealtWith = (before: TriageEntry, after: TriageEntry, bucket: TriageBucket = 'inbox') =>
    followEntry(before, after, { bucket, viewerId: 'me' }).isDealtWith

  test('is dealt with when its reader marked it done, snoozed it or took that back', () => {
    const mine = { ...snoozed, decidedByUserId: 'me' }
    expect(isDealtWith(pull(), pull(done))).toBe(true)
    expect(isDealtWith(pull(), pull(mine))).toBe(true)
    expect(isDealtWith(pull(mine), pull({ ...mine, status: 'open' }), 'snoozed')).toBe(true)
  })

  test('an issue that was resolved and an alert that was muted are dealt with too', () => {
    const issue = (status: 'unresolved' | 'resolved') =>
      entryOf([], { waiting: [issueRow({ status })] })
    expect(isDealtWith(issue('unresolved'), issue('resolved'))).toBe(true)
    const alert = (state: 'firing' | 'armed' | 'muted') =>
      entryOf([], { rules: [ruleRow({ state })] })
    expect(isDealtWith(alert('firing'), alert('muted'))).toBe(true)
    expect(isDealtWith(alert('firing'), alert('armed'))).toBe(false)
  })

  test('one that calmed down or was put away by a teammate still has its reader', () => {
    const log = (hourly: number[]) => entryOf([], { patterns: [patternRow({ hourly })] })
    expect(isDealtWith(log([0, 14]), log([14, 0]))).toBe(false)
    const theirs = pull({ ...done, decidedByUserId: 'ada' })
    expect(isDealtWith(pull(), theirs)).toBe(false)
    expect(followEntry(pull(), theirs, { bucket: 'inbox', viewerId: 'me' }).entry).toBe(theirs)
  })

  test('and so has one whose snooze ran out', () => {
    const [during, after] = [NOW, minutes(61)].map(
      (now) => entriesOf(itemsOf({ pulls: [pullRow()] }), recordsOf(snoozed), UNSCOPED, now)[0],
    ) as [TriageEntry, TriageEntry]
    expect(during.status.snoozedUntil).not.toBeNull()
    expect(isDealtWith(during, after, 'snoozed')).toBe(false)
  })

  test('handing it over deals with it only where the list is what is mine', () => {
    const [mine, theirs] = [pull({ ...done, status: 'open', assigneeUserId: 'me' }), pull()]
    expect(isDealtWith(mine, theirs, 'assigned')).toBe(true)
    expect(isDealtWith(mine, theirs)).toBe(false)
  })
})

describe('narrowing', () => {
  const entries = bucketEntries(entriesOf(ITEMS, recordsOf(), UNSCOPED, NOW), {
    bucket: 'inbox',
    viewerId: undefined,
  })
  const found = (words: string) =>
    entries.filter((entry) => matchesWords(entry, words)).map(({ item }) => item.id)

  test('a tab leaves its own kind', () => {
    const kinds = (filter: Parameters<typeof matchesFilter>[1]) =>
      entries.filter((entry) => matchesFilter(entry, filter)).map(({ item }) => item.kind)
    expect(kinds('reviews')).toEqual(['review'])
    expect(kinds('logs')).toEqual(['log'])
    expect(kinds(undefined)).toHaveLength(entries.length)
  })

  test('every word counts, in any order, in the title, the place and the number', () => {
    expect(found('checkout ADD')).toEqual(['acme/web#7'])
    expect(found('#7')).toEqual(['acme/web#7'])
    expect(found('checkout-api timed')).toEqual(['project:1/log:feedface01'])
    expect(found('cart banana')).toEqual([])
  })

  test('alerts have a tab where alerts can be', () => {
    const labels = (...args: Parameters<typeof tabsOf>) => tabsOf(...args).map(({ label }) => label)
    expect(labels('inbox', false)).toEqual(['Issues', 'Pull requests', 'Logs', 'Alerts'])
    expect(labels('inbox', true)).not.toContain('Alerts')
    expect(labels('assigned', false)).not.toContain('Alerts')
  })
})
