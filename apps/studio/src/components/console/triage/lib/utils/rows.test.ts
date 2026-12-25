import { describe, expect, test } from 'bun:test'
import { issueRow, itemOf } from '../../../shared/console-fixtures'
import type { TriageEntry } from '../types'
import { goneRows, mergeLeaving } from './rows'

const entry = (id: string): TriageEntry => ({
  item: itemOf({ waiting: [issueRow({ id })] }),
  status: {
    done: false,
    snoozedUntil: null,
    assigneeUserId: null,
    decidedAt: null,
    decidedBy: null,
  },
})
const idsOf = (rows: TriageEntry[]) => rows.map(({ item }) => item.issue?.id)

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
