import { afterEach, describe, expect, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import { type TriageRecord, triageQuery, viewerQuery } from '@/integrations/studio-api'
import { closeWindow, openWindow } from '@/shared/open-window'
import { useConsoleStore } from '../../use-console-store'
import { triageRecord, VIEWER } from '../console-fixtures'
import { decidedSince, handedOnSince, leftNote, undoOwn } from './utils'

const MINE = triageRecord({ decidedByUserId: VIEWER.id, decidedByName: VIEWER.name })
const TEOS = triageRecord({
  decidedByUserId: 'u-teo',
  decidedByName: 'Teo Varga',
  updatedAt: new Date(MINE.updatedAt.getTime() + 1_000),
})

/** A console that knows who looks at it and what was decided last. */
function consoleAfter(record: TriageRecord): QueryClient {
  const queryClient = new QueryClient()
  queryClient.setQueryData(viewerQuery().queryKey, VIEWER)
  queryClient.setQueryData(triageQuery().queryKey, [record])
  return queryClient
}

afterEach(() => {
  closeWindow()
  useConsoleStore.setState({ toast: null })
})

describe('who decided about it since', () => {
  const since = (record: TriageRecord, before?: TriageRecord) =>
    decidedSince(consoleAfter(record), { ref: record, before })

  test('is a teammate, by name', () => {
    expect(since(TEOS, MINE)).toBe('Teo Varga')
    expect(since(TEOS)).toBe('Teo Varga')
    expect(since({ ...TEOS, decidedByName: null })).toBe('somebody else')
  })

  test('is nobody while it is still what one decided oneself', () => {
    expect(since(MINE, TEOS)).toBeNull()
  })

  test('is nobody while the console has only heard what was decided before', () => {
    expect(since(TEOS, { ...TEOS })).toBeNull()
  })
})

test('it was handed on once it is no longer with the one it went to', () => {
  const queryClient = consoleAfter(triageRecord({ assigneeUserId: 'u-teo' }))
  expect(handedOnSince(queryClient, MINE, 'u-teo')).toBeNull()
  expect(handedOnSince(queryClient, MINE, 'u-ines')).toBe('somebody else')
  expect(handedOnSince(queryClient, MINE, null)).toBe('somebody else')
})

test('what stays is said with who changed it, each of them once', () => {
  expect(leftNote(1, ['Teo Varga'])).toBe('Not undone: Teo Varga changed it since.')
  expect(leftNote(2, ['Teo Varga', 'Ines Duarte'])).toBe(
    'Not undone: Teo Varga and Ines Duarte changed them since.',
  )
  expect(leftNote(5, ['somebody else', 'somebody else'])).toBe(
    'Undone for 3 of 5. Somebody else changed the rest since.',
  )
})

describe('an undo', () => {
  /** What it took back of three items, and what the toast says after it. */
  function after(changed: Record<string, string>) {
    openWindow()
    const taken: string[][] = []
    undoOwn(
      ['a', 'b', 'c'],
      (item) => changed[item] ?? null,
      (own) => taken.push(own),
    )
    return { taken, said: useConsoleStore.getState().toast?.message }
  }

  test('takes back everything nobody else touched, and has nothing to add', () => {
    expect(after({})).toEqual({ taken: [['a', 'b', 'c']], said: undefined })
  })

  test('leaves what somebody else changed, and says so', () => {
    const left = 'Undone for 2 of 3. Teo Varga changed the rest since.'
    expect(after({ b: 'Teo Varga' })).toEqual({ taken: [['a', 'c']], said: left })
  })

  test('asks for nothing when all of it is somebody else’s by now', () => {
    const { taken } = after({ a: 'Teo Varga', b: 'Teo Varga', c: 'Teo Varga' })
    expect(taken).toEqual([])
  })
})
