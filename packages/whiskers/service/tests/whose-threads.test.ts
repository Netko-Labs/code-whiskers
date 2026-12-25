import { afterEach, describe, expect, mock, test } from 'bun:test'
import { renderRulingMarker } from '../src/review/render'
import { isOpenBlocker } from '../src/review/settle'
import { fetchBotThreads, type ThreadComment } from '../src/review/threads'
import { fakeGithub } from './support/github'
import { rewrite } from './support/rewrite'
import { BOT, countAnew, threadNode, threadsPage } from './support/threads'

const REF = { owner: 'acme', repo: 'shop', prNumber: 41 }

async function listed(node = threadNode()) {
  fakeGithub({ reviewThreads: threadsPage([node]) })
  return await fetchBotThreads(REF, BOT)
}
/** The thread as if its first comment had been another one. */
function begunWith(over: Partial<ThreadComment>) {
  const node = threadNode()
  rewrite(node.root.nodes[0], over)
  return node
}

afterEach(() => mock.restore())

describe('a conversation is one of the bot’s findings', () => {
  test('when the bot began it with one', async () => {
    expect(await listed()).toHaveLength(1)
  })

  test('not when somebody else wrote theirs just like one', async () => {
    expect(await listed(begunWith({ author: { kind: 'User', login: 'mallory' } }))).toEqual([])
    expect(await listed(begunWith({ author: null }))).toEqual([])
  })

  test('not when the bot said something else there', async () => {
    expect(await listed(begunWith({ body: 'This file was too long to read.' }))).toEqual([])
  })
})

test('its line is told with the commit that has it, also where GitHub has lost it since', async () => {
  const node = threadNode()
  countAnew(node, 'bbbbbbb2', 4)
  expect(await listed(node)).toMatchObject([{ line: 14, countedOn: 'bbbbbbb2' }])
  node.line = null
  expect(await listed(node)).toMatchObject([{ line: 10, countedOn: 'aaaaaaa1' }])
})

test('a withdrawn finding that is opened again is open, whatever was said before', async () => {
  const withdrawal = `**Withdrawn.**${renderRulingMarker({ outcome: 'withdrawn', round: 1 })}`
  const said = [
    { by: 'mina', association: 'MEMBER', body: 'Intended.', at: '2026-12-20T10:30:00Z' },
    { by: BOT, kind: 'Bot', body: withdrawal, at: '2026-12-20T11:00:00Z' },
  ]
  const [thread] = await listed(threadNode({ said }))
  expect(thread).toMatchObject({ isReopened: true, replies: [] })
  expect(thread && isOpenBlocker(thread)).toBe(true)
})
