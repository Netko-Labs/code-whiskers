import { describe, expect, test } from 'bun:test'
import { issueRow, itemOf } from '../../../shared/console-fixtures'
import type { TriageEntry } from '../types'
import { goneRows, groupByRecency, mergeLeaving, recencyOf } from './rows'

/** Local times: a day here is the reader's day. */
const NOW = new Date(2026, 11, 24, 15, 0)
const at = (day: number, hour = 12) => new Date(2026, 11, day, hour)

const entry = (id: string, lastSeen = at(24)): TriageEntry => ({
  item: itemOf({ waiting: [issueRow({ id, lastSeen })] }),
  status: {
    done: false,
    snoozedUntil: null,
    assigneeUserId: null,
    decidedAt: null,
    decidedBy: null,
  },
})
const idsOf = (rows: TriageEntry[]) => rows.map(({ item }) => item.issue?.id)

describe('how long ago', () => {
  test('today starts at midnight, a week is today and six days before', () => {
    expect(recencyOf(at(24, 0), NOW)).toBe('today')
    expect(recencyOf(at(23, 23), NOW)).toBe('week')
    expect(recencyOf(at(18, 0), NOW)).toBe('week')
    expect(recencyOf(at(17, 23), NOW)).toBe('earlier')
    expect(recencyOf(null, NOW)).toBe('earlier')
  })

  test('bands that hold nothing are left out, and a band keeps the order of the list', () => {
    const rows = mergeLeaving([entry('a'), entry('b', at(2)), entry('c')], [])
    const groups = groupByRecency(rows, ({ item }) => item.at, NOW)
    expect(groups.map(({ label, rows }) => [label, idsOf(rows)])).toEqual([
      ['Today', ['a', 'c']],
      ['Earlier', ['b']],
    ])
  })
})

describe('a row that leaves', () => {
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => entry(id)) as [
    TriageEntry,
    TriageEntry,
    TriageEntry,
    TriageEntry,
  ]

  test('folds away where it was, not at the end', () => {
    const gone = goneRows([a, b, c], [a, c])
    expect(gone).toEqual([{ entry: b, index: 1 }])
    const rows = mergeLeaving([a, c], gone)
    expect(idsOf(rows)).toEqual(['a', 'b', 'c'])
    expect(rows.map(({ isLeaving }) => isLeaving)).toEqual([false, true, false])
  })

  test('several at once keep their places', () => {
    expect(idsOf(mergeLeaving([b], goneRows([a, b, c, d], [b])))).toEqual(['a', 'b', 'c', 'd'])
  })

  test('one that came back is not there twice', () => {
    expect(idsOf(mergeLeaving([a, b], [{ entry: b, index: 0 }]))).toEqual(['a', 'b'])
  })
})
