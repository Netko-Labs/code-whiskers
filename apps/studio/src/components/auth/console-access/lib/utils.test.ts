import { afterAll, beforeAll, describe, expect, spyOn, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import { ResponseError } from '@/integrations/observability'
import { type Viewer, viewerQuery } from '@/integrations/studio-api'
import { withWindow } from '@/shared/open-window'
import { accessOf, checkStateOf, leaving, uncheckedReason } from './utils'

const viewer: Viewer = {
  id: 'u1',
  name: 'Mina',
  email: 'mina@example.com',
  githubLogin: 'mina',
  hasAccess: true,
}
const newcomer: Viewer = { ...viewer, hasAccess: false }

describe('accessOf', () => {
  test('a session that ended wins over what was read before it did', () => {
    expect(accessOf({ viewer, error: new ResponseError('gone', 401) })).toBe('signed-out')
  })

  test('a server that fails or a line that drops never signs anyone out', () => {
    expect(accessOf({ viewer, error: new ResponseError('down', 502) })).toBe('member')
    expect(accessOf({ viewer: newcomer, error: new TypeError('offline') })).toBe('newcomer')
    expect(accessOf({ viewer: undefined, error: new ResponseError('down', 502) })).toBe(
      'unreachable',
    )
  })

  test('without an answer the console stays shut', () => {
    expect(accessOf({ viewer: undefined, error: null })).toBe('opening')
    expect(accessOf({ viewer: newcomer, error: null })).toBe('newcomer')
    expect(accessOf({ viewer, error: null })).toBe('member')
  })
})

test('only who was in is told that the session ended', () => {
  expect(leaving('/console/issues/42', true)).toEqual({
    redirect: '/console/issues/42',
    ended: true,
  })
  expect(leaving('/console', true)).toEqual({ ended: true })
  expect(leaving('/console/issues/42', false)).toEqual({ redirect: '/console/issues/42' })
})

describe('a studio that does not say whether someone may come in', () => {
  const { hasAccess: _, ...silent } = viewer
  const answer = spyOn(globalThis, 'fetch')
  withWindow()
  beforeAll(() => {
    answer.mockImplementation((async () => Response.json(silent)) as unknown as typeof fetch)
  })
  afterAll(() => {
    answer.mockRestore()
  })

  async function accessAfterAsking(known?: Viewer) {
    const client = new QueryClient()
    const query = { ...viewerQuery(), staleTime: 0, retry: false }
    client.setQueryData(query.queryKey, known)
    await client.fetchQuery(query).catch(() => undefined)
    const state = client.getQueryState(query.queryKey)
    return accessOf({ viewer: state?.data, error: state?.error })
  }

  test('leaves everyone where its last clear answer put them', async () => {
    expect(await accessAfterAsking(viewer)).toBe('member')
    expect(await accessAfterAsking(newcomer)).toBe('newcomer')
  })

  test('has not answered someone who arrives', async () => {
    expect(await accessAfterAsking()).toBe('unreachable')
  })
})

describe('checkStateOf', () => {
  const asked = { organizations: 0, repositories: 0, waiting: [] }

  test('a GitHub that does not answer is not a refusal, even after one', () => {
    expect(checkStateOf(undefined, null)).toBe('checking')
    expect(checkStateOf(asked, null)).toBe('refused')
    expect(checkStateOf(asked, new ResponseError('worker down', 502))).toBe('unanswered')
  })

  test('nor is a sign-in that GitHub cannot be asked with', () => {
    const skipped = { ...asked, skipped: 'no-github-account' } as const
    expect(checkStateOf(skipped, null)).toBe('unanswered')
    expect(uncheckedReason(skipped, null)).toBe(
      'Not checked: GitHub no longer knows this sign-in. Sign out and sign in again.',
    )
    expect(uncheckedReason(asked, null)).toBeNull()
  })
})
