import { describe, expect, test } from 'bun:test'
import type { TriageRecord } from '@/integrations/studio-api'
import type { WhiskersProject } from '@/integrations/whiskers'
import { issueRow, pullRow, reviewRow, triageRecord } from '../../console-fixtures'
import { resolveScope, UNSCOPED } from '../../console-scope'
import { consoleItemsOf } from './collect'
import { doneRecords, matchRecords, mergePulls } from './done'

const HOUR_MS = 60 * 60 * 1000
const NOW = new Date(Date.UTC(2026, 11, 24, 12, 0))
const ago = (hours: number) => new Date(NOW.getTime() - hours * HOUR_MS)

const done = (itemRef: string, patch: Partial<TriageRecord> = {}) =>
  triageRecord({ itemRef, status: 'archived', updatedAt: ago(1), ...patch })

const ofIssue = (itemRef: string, patch: Partial<TriageRecord> = {}) =>
  done(itemRef, { scope: 'project:1', itemKind: 'issue', status: 'resolved', ...patch })

describe('doneRecords', () => {
  const refs = (...records: TriageRecord[]) =>
    doneRecords(records, NOW).map(({ itemRef }) => itemRef)

  test('what was put away in the last seven days, the last decision first', () => {
    expect(
      refs(
        done('#1', { updatedAt: ago(30) }),
        ofIssue('i2'),
        done('#3', { updatedAt: ago(7 * 24 + 1) }),
        done('#4', { status: 'open' }),
      ),
    ).toEqual(['i2', '#1'])
  })

  test('a snooze is not done, and neither is a dismissed finding', () => {
    expect(
      refs(
        done('#1', { status: 'snoozed', snoozedUntil: ago(-5) }),
        ofIssue('i1', {
          status: 'archived',
          archiveMode: 'until',
          archiveValue: ago(-5).toISOString(),
        }),
        done('pay.ts:SQL', { itemKind: 'finding', status: 'dismissed' }),
        ofIssue('i2', { status: 'archived', archiveMode: 'forever' }),
      ),
    ).toEqual(['i2'])
  })
})

test('a pull request in both lists is the one from the list that says it is open', () => {
  const open = pullRow({ title: 'open' })
  const [first, second] = mergePulls([open], [pullRow({ owner: 'Acme' }), pullRow({ number: 8 })])
  expect(first).toBe(open)
  expect(second?.number).toBe(8)
})

describe('matchRecords', () => {
  const projects = [{ id: '1', name: 'checkout', repository: 'acme/checkout' }] as WhiskersProject[]
  const items = consoleItemsOf({
    waiting: [],
    held: [issueRow({ id: 'i1', status: 'resolved' })],
    pulls: [pullRow({ state: 'merged' }), pullRow({ number: 9, latest: reviewRow() })],
    patterns: [],
    rules: [],
    projects,
  })
  const Answered = { status: 'ready', answeredAt: 1 } as const
  const Lists = { issues: Answered, reviews: Answered, logs: Answered }
  const match = (records: TriageRecord[], scope = UNSCOPED, lists = {}) => {
    const sources = { ...Lists, ...lists }
    const { items: found, goneCount } = matchRecords(items, records, scope, sources)
    return { ids: found.map(({ id }) => id).sort(), goneCount }
  }

  test('the items the decisions are about, and how many are about something gone', () => {
    const records = [ofIssue('i1'), done('#7', { scope: 'Acme/Web' }), ofIssue('deleted')]
    expect(match(records)).toEqual({ ids: ['acme/web#7', 'project:1/i1'], goneCount: 1 })
  })

  test('only what the scope covers is missed in it', () => {
    const records = [ofIssue('i1'), ofIssue('gone', { scope: 'project:2' }), done('#99')]
    expect(match(records, resolveScope('project:1', projects))).toEqual({
      ids: ['project:1/i1'],
      goneCount: 0,
    })
  })

  test('nothing is called gone by a list that did not answer, or holds more than was read', () => {
    const records = [ofIssue('deleted'), done('#99'), done('f00', { itemKind: 'log' })]
    const gone = (lists: object) => match(records, UNSCOPED, lists).goneCount
    expect(gone({})).toBe(3)
    expect(gone({ issues: { status: 'pending', answeredAt: 0 } })).toBe(2)
    expect(gone({ reviews: { status: 'missing', answeredAt: 0 } })).toBe(2)
    expect(gone({ logs: { ...Answered, isCut: true } })).toBe(2)
  })
})
