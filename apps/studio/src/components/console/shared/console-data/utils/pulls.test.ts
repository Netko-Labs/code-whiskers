import { describe, expect, test } from 'bun:test'
import type { TriageRecord } from '@/integrations/studio-api'
import { HOUR_MS } from '@/shared/format-date'
import { pullRow, triageRecord } from '../../console-fixtures'
import { DONE_PULLS_HELD } from '../values'
import { heldPullRefs, isWaitingCut, mergePulls, refsBeyond } from './pulls'

const NOW = new Date(Date.UTC(2026, 11, 24, 12, 0))
const inHours = (hours: number) => new Date(NOW.getTime() + hours * HOUR_MS)

test('a pull request in both lists is the one from the list that says it is open', () => {
  const open = pullRow({ title: 'open' })
  const [first, second] = mergePulls([open], [pullRow({ owner: 'Acme' }), pullRow({ number: 8 })])
  expect(first).toBe(open)
  expect(second?.number).toBe(8)
})

describe('heldPullRefs', () => {
  const mine = (itemRef: string, patch: Partial<TriageRecord> = {}) =>
    triageRecord({ itemRef, assigneeUserId: 'me', ...patch })
  const nobodys = { assigneeUserId: null }

  test('mine by name, always in the same order, and nothing that is no pull request', () => {
    const records = [
      mine('#9'),
      mine('#7', { scope: 'Acme/Web' }),
      mine('#8', { assigneeUserId: 'ana' }),
      mine('issue-1', { scope: 'project:1', itemKind: 'issue' }),
      mine('seven'),
    ]
    expect(heldPullRefs(records, 'me', NOW)).toEqual(['acme/web#7', 'acme/web#9'])
    expect(heldPullRefs(records, undefined, NOW)).toEqual([])
  })

  test('whatever somebody snoozed, until the day it comes back on', () => {
    const snoozed = (itemRef: string, hours: number) =>
      triageRecord({ itemRef, ...nobodys, status: 'snoozed', snoozedUntil: inHours(hours) })
    expect(heldPullRefs([snoozed('#7', 5), snoozed('#8', -5)], 'me', NOW)).toEqual(['acme/web#7'])
  })

  test('of those I was done with the last ones, because one that moves again is mine again', () => {
    const done = Array.from({ length: DONE_PULLS_HELD + 1 }, (_, hours) =>
      mine(`#${hours}`, { status: 'resolved', updatedAt: inHours(-hours) }),
    )
    const refs = heldPullRefs(done, 'me', NOW)
    expect(refs).toContain('acme/web#0')
    expect(refs).toHaveLength(DONE_PULLS_HELD)
    expect(refs).not.toContain(`acme/web#${DONE_PULLS_HELD}`)
  })
})

test('only what a cut list left out is asked for again', () => {
  const refs = ['acme/web#7', 'acme/web#900']
  const pulls = [pullRow({ owner: 'Acme' })]
  expect(refsBeyond({ pulls, isCut: true }, refs)).toEqual(['acme/web#900'])
  expect(refsBeyond({ pulls, isCut: false }, refs)).toEqual([])
  expect(refsBeyond(undefined, refs)).toEqual([])
})

describe('isWaitingCut', () => {
  const waiting = pullRow({ band: 'needs_you' })
  const looping = pullRow({ band: 'in_loop' })

  test('those that wait are listed first, so past any other one none of them is missing', () => {
    expect(isWaitingCut({ pulls: [waiting, looping], isCut: true })).toBe(false)
    expect(isWaitingCut({ pulls: [waiting], isCut: true })).toBe(true)
    expect(isWaitingCut({ pulls: [waiting], isCut: false })).toBe(false)
    expect(isWaitingCut(undefined)).toBe(false)
  })

  test('a worker that does not say where one stands may have left out any', () => {
    expect(isWaitingCut({ pulls: [pullRow({ band: undefined })], isCut: true })).toBe(true)
    expect(isWaitingCut({ pulls: [pullRow({ band: null })], isCut: true })).toBe(true)
  })
})
