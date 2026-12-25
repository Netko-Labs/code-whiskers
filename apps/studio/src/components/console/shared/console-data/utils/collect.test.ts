import { describe, expect, test } from 'bun:test'
import type { WhiskersProject } from '@/integrations/whiskers'
import { issueRow, patternRow, pullRow, ruleRow } from '../../console-fixtures'
import type { ItemRows } from '../types'
import { consoleItemsOf } from './collect'

const PROJECTS = [{ id: '1', name: 'checkout', repository: 'acme/checkout' }] as WhiskersProject[]
const at = (minute: number) => new Date(Date.UTC(2026, 11, 24, 12, minute))

const collect = (rows: Partial<ItemRows>) =>
  consoleItemsOf({
    waiting: [],
    held: [],
    pulls: [],
    patterns: [],
    rules: [],
    projects: PROJECTS,
    ...rows,
  })

describe('consoleItemsOf', () => {
  test('an issue that waits and is held too is one item, and it waits', () => {
    const items = collect({
      waiting: [issueRow({ id: 'both' })],
      held: [issueRow({ id: 'both' }), issueRow({ id: 'mine', badges: [] })],
    })
    expect(items.map(({ issue, isWaiting }) => [issue?.id, isWaiting])).toEqual([
      ['both', true],
      ['mine', false],
    ])
  })

  test('one that is held is not back in the inbox because it once was new', () => {
    const [item] = collect({ held: [issueRow({ badges: ['new'] })] })
    expect(item?.isWaiting).toBe(false)
  })

  test('the log lines that repeat an issue go along with it, whoever else logged them', () => {
    const items = collect({
      waiting: [issueRow()],
      patterns: [
        patternRow({ hash: 'a', issueId: 'issue-1' }),
        patternRow({ hash: 'b', issueId: 'issue-1' }),
        patternRow({ hash: 'c' }),
      ],
    })
    const issue = items.find(({ kind }) => kind === 'error')
    expect(issue?.echoes?.map(({ hash }) => hash)).toEqual(['a', 'b'])
    expect(items.filter(({ isWaiting }) => isWaiting).map(({ id }) => id)).toEqual([
      'project:1/issue-1',
      'project:1/log:c',
    ])
  })

  test('a rule waits only while it fires', () => {
    const rules = (['firing', 'armed', 'muted'] as const).map((state) =>
      ruleRow({ id: state, state }),
    )
    const waiting = collect({ rules }).filter(({ isWaiting }) => isWaiting)
    expect(waiting.map(({ alert }) => alert?.id)).toEqual(['firing'])
  })

  test('the one that moved last comes first', () => {
    const items = collect({
      waiting: [issueRow({ lastSeen: at(1) })],
      pulls: [pullRow()],
      rules: [ruleRow({ lastFiredAt: at(9) })],
    })
    expect(items.map(({ kind }) => kind)).toEqual(['alert', 'error', 'review'])
  })

  test('an item is placed by its project, and by its number when that is gone', () => {
    const [known, gone] = collect({
      waiting: [issueRow(), issueRow({ id: 'issue-2', projectId: '9' })],
    })
    expect(known).toMatchObject({ scopeLabel: 'checkout', repository: 'acme/checkout' })
    expect(gone).toMatchObject({ scopeLabel: 'project 9', repository: null })
  })
})
