import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { Finding } from '@code-whiskers/whiskers-domain'
import { readDecisions } from './decisions'
import { threadOfRow } from './settle'
import * as threads from './threads'

const REF = { owner: 'acme', repo: 'shop', prNumber: 41 }
const { app } = whiskersEnvConfig
const { internalToken } = app

beforeEach(() => Object.assign(app, { internalToken: 'studio' }))
afterEach(() => {
  Object.assign(app, { internalToken })
  mock.restore()
})

test('what the console says is asked for each decision, however short ago the last one was', async () => {
  spyOn(threads, 'listThreads').mockResolvedValue({ own: [], foreign: [] })
  let dismissed = ['src/cart.ts: Skips the first item']
  const listed = () => dismissed.map((itemRef) => ({ itemKind: 'finding', itemRef }))
  spyOn(globalThis, 'fetch').mockImplementation((async () => Response.json(listed())) as never)
  const heard = async () => (await readDecisions(REF)).suppressions?.map(({ itemRef }) => itemRef)

  expect(await heard()).toEqual(dismissed)
  dismissed = []
  expect(await heard()).toEqual([])
})

test('a closing nobody explained stands while the list of what the console dismissed is cut', async () => {
  const thread = threadOfRow({ title: 'Skips the first item' } as Finding)
  const own = [{ ...thread, isUnexplained: true }]
  spyOn(threads, 'listThreads').mockResolvedValue({ own, foreign: [] })
  let headers: Record<string, string> = { 'x-suppressions-truncated': 'true' }
  spyOn(globalThis, 'fetch').mockImplementation((async () =>
    Response.json([], { headers })) as never)
  const ref = { ...REF, repo: 'cut-list' }
  const isClosed = async () => (await readDecisions(ref)).threads?.map((one) => one.isResolved)

  expect(await isClosed()).toEqual([true])
  headers = {}
  expect(await isClosed()).toEqual([false])
})
