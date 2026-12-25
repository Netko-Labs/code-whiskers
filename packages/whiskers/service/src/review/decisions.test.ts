import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { readDecisions } from './decisions'
import * as threads from './threads'

const REF = { owner: 'acme', repo: 'shop', prNumber: 41 }
const { app } = whiskersEnvConfig
const { internalToken } = app

afterEach(() => {
  Object.assign(app, { internalToken })
  mock.restore()
})

test('what the console says is asked for each decision, however short ago the last one was', async () => {
  Object.assign(app, { internalToken: 'studio' })
  spyOn(threads, 'listThreads').mockResolvedValue({ own: [], foreign: [] })
  let dismissed = ['src/cart.ts: Skips the first item']
  const listed = () => dismissed.map((itemRef) => ({ itemKind: 'finding', itemRef }))
  spyOn(globalThis, 'fetch').mockImplementation((async () => Response.json(listed())) as never)
  const heard = async () => (await readDecisions(REF)).suppressions?.map(({ itemRef }) => itemRef)

  expect(await heard()).toEqual(dismissed)
  dismissed = []
  expect(await heard()).toEqual([])
})
