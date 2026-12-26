import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { updateAlertRule } from '@/integrations/alerts-api'
import { isJustRefused } from '@/integrations/own-writes'
import {
  assignTriage,
  recordTriage,
  setIssueLifecycle,
  type TriageItemRef,
  triageKey,
} from '@/integrations/studio-api'
import { closeWindow, openWindow } from '@/shared/open-window'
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
import type { FollowRequest, TriageEntry } from '../types'
import {
  bucketEntries,
  doneEntries,
  entriesOf,
  followEntry,
  matchesFilter,
  matchesWords,
  tabsOf,
  writtenAs,
} from './entries'

/** How the list stands when a row leaves it, and what this tab is writing about just then. */
type FollowedWhile = Partial<Pick<FollowRequest, 'bucket' | 'isBack'>> & { writing?: string }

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

afterEach(() => {
  mock.restore()
  closeWindow()
})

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
  const issue = (
    status: 'unresolved' | 'resolved' | 'archived',
    ...records: Parameters<typeof recordsOf>
  ) => entryOf(records, { waiting: [issueRow({ id: 'mine', status, archivedUntil: null })] })
  const alert = (state: 'firing' | 'armed' | 'muted') =>
    entryOf([], { rules: [ruleRow({ state })] })
  const isDealtWith = (
    before: TriageEntry,
    after: TriageEntry,
    { bucket = 'inbox', isBack = false, writing }: FollowedWhile = {},
  ) =>
    followEntry(before, after, {
      bucket,
      viewerId: 'me',
      isBack,
      isBeingWritten: (thing) => thing === writing,
    }).isDealtWith

  test('is dealt with when its reader marked it done, snoozed it or took that back', () => {
    const mine = { ...snoozed, decidedByUserId: 'me' }
    expect(isDealtWith(pull(), pull(done))).toBe(true)
    expect(isDealtWith(pull(), pull(mine))).toBe(true)
    const isBack = pull({ ...mine, status: 'open' })
    const bucket = 'snoozed'
    expect(isDealtWith(pull(mine), isBack, { bucket, writing: triageKey(mine) })).toBe(true)
  })

  test('an issue its reader resolved and an alert they muted are dealt with too', () => {
    expect(isDealtWith(issue('unresolved'), issue('resolved'), { writing: 'mine' })).toBe(true)
    expect(isDealtWith(alert('firing'), alert('muted'), { writing: 'rule-1' })).toBe(true)
    expect(isDealtWith(alert('firing'), alert('armed'), { writing: 'rule-1' })).toBe(false)
  })

  test('one that calmed down or was put away by a teammate still has its reader', () => {
    const log = (hourly: number[]) => entryOf([], { patterns: [patternRow({ hourly })] })
    expect(isDealtWith(log([0, 14]), log([14, 0]))).toBe(false)
    expect(isDealtWith(alert('firing'), alert('muted'))).toBe(false)
    const theirs = pull({ ...done, decidedByUserId: 'ada' })
    expect(isDealtWith(pull(), theirs)).toBe(false)
    const follow = { bucket: 'inbox', viewerId: 'me', isBack: false } as const
    expect(followEntry(pull(), theirs, { ...follow, isBeingWritten: () => false }).entry).toBe(
      theirs,
    )
  })

  test('also while the list knows it and nobody has said yet whose decision it was', () => {
    const assignedByMe = { ...MINE, decidedByUserId: 'me' }
    const snoozedByMe = { ...assignedByMe, status: 'archived' as const }
    expect(isDealtWith(issue('unresolved'), issue('resolved'))).toBe(false)
    expect(isDealtWith(issue('unresolved', assignedByMe), issue('resolved', assignedByMe))).toBe(
      false,
    )
    const open = issue('unresolved', { ...MINE, decidedByUserId: null, updatedAt: minutes(1) })
    for (const after of [issue('unresolved', snoozedByMe), open]) {
      expect(isDealtWith(issue('archived', snoozedByMe), after, { bucket: 'snoozed' })).toBe(false)
    }
  })

  test('and so has one whose snooze ran out', () => {
    const [during, after] = [NOW, minutes(61)].map(
      (now) => entriesOf(itemsOf({ pulls: [pullRow()] }), recordsOf(snoozed), UNSCOPED, now)[0],
    ) as [TriageEntry, TriageEntry]
    expect(during.status.snoozedUntil).not.toBeNull()
    expect(isDealtWith(during, after, { bucket: 'snoozed' })).toBe(false)
  })

  test('handing it over deals with it only where the list is what is mine', () => {
    const [mine, theirs] = [pull({ ...done, status: 'open', assigneeUserId: 'me' }), pull()]
    const writing = triageKey(done)
    expect(isDealtWith(mine, theirs, { bucket: 'assigned', writing })).toBe(true)
    expect(isDealtWith(mine, theirs, { writing })).toBe(false)
    expect(isDealtWith(mine, theirs, { bucket: 'assigned' })).toBe(false)
  })

  test('assigning or reopening one that a teammate put away does not take its reader away', () => {
    const record = { ...done, decidedByUserId: 'ada' }
    const handed = pull({ ...record, assigneeUserId: 'me' })
    expect(isDealtWith(pull(), handed, { writing: triageKey(record) })).toBe(false)
    const resolved = { ...MINE, status: 'resolved' as const, decidedByUserId: 'ada' }
    const reopened = issue('unresolved', { ...resolved, updatedAt: minutes(1) })
    expect(isDealtWith(issue('unresolved', MINE), reopened, { writing: 'mine' })).toBe(false)
  })

  test('back from its own page, what names nobody was done there', () => {
    const isBack = true
    expect(isDealtWith(issue('unresolved'), issue('archived'), { isBack })).toBe(true)
    expect(isDealtWith(alert('firing'), alert('muted'), { isBack })).toBe(true)
    const mine = pull({ ...done, status: 'open', assigneeUserId: 'me' })
    expect(isDealtWith(mine, pull(), { bucket: 'assigned', isBack })).toBe(true)
    expect(isDealtWith(pull(), pull({ ...done, decidedByUserId: 'ada' }), { isBack })).toBe(false)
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

test('an item answers for whatever this tab wrote about it, of each kind', async () => {
  // In no other file: a refusal is remembered for a second, whichever test it came from.
  const items = itemsOf({
    waiting: [issueRow({ id: 'refused' })],
    held: [issueRow({ id: 'kept', badges: [] })],
    pulls: [pullRow({ number: 99 })],
    patterns: [patternRow({ hash: 'feedface99' })],
    rules: [ruleRow({ id: 'rule-99' })],
  })
  const isRefused = (id: string) =>
    items.some((item) => item.id === id && writtenAs(item).some(isJustRefused))
  const refOf = (id: string) => items.find((item) => item.id === id)?.triage as TriageItemRef
  const lifecycle = { status: 'resolved', resolve: { mode: 'now' } } as const
  const writes: [string, () => Promise<unknown>][] = [
    [
      'project:1/refused',
      () => setIssueLifecycle({ scope: 'project:1', issueIds: ['refused'], ...lifecycle }),
    ],
    ['project:1/kept', () => assignTriage(refOf('project:1/kept'), null)],
    ['acme/web#99', () => recordTriage({ ...refOf('acme/web#99'), status: 'archived' })],
    [
      'project:1/log:feedface99',
      () => recordTriage({ ...refOf('project:1/log:feedface99'), status: 'archived' }),
    ],
    ['alert:rule-99', () => updateAlertRule('rule-99', { isMuted: true })],
  ]
  openWindow()
  spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'))
  for (const [id, write] of writes) {
    expect(isRefused(id)).toBe(false)
    await expect(write()).rejects.toThrow()
    expect(isRefused(id)).toBe(true)
  }
})
