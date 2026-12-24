import { beforeEach, describe, expect, test } from 'bun:test'
import { repository } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { fakeWorker, HEAD } from './shared/fake-worker'
import { callTool, LOOP_KEY, seedCheckout } from './shared/mcp-client'

const PR = 'acme-labs/checkout#418'
const READY = {
  head: HEAD,
  isReady: true,
  isOpen: true,
  isCurrentHead: true,
  verdict: 'mergeable',
  ci: 'green',
}

const worker = fakeWorker()

const call = (name: string, args: Record<string, unknown> = {}, caller = LOOP_KEY) =>
  callTool(name, { pr: PR, ...args }, caller)
const letAgentsMerge = (isAgentMergeAllowed: boolean) =>
  db.update(repository).set({ isAgentMergeAllowed })
const asked = () => worker.calls.map(({ route }) => route)

beforeEach(async () => {
  await seedCheckout()
  worker.answers('readiness', () => READY)
  worker.answers('merge', () => ({ merged: true }))
  worker.answers('reply', () => ({ url: 'https://github.test/r1' }))
  worker.answers('review', () => ({ state: 'started', message: 'Reviewing abcdef1.' }))
})

describe('a repository that keeps merging to people', () => {
  test('is ready for a person, and merge_pr is refused, auto or not', async () => {
    await letAgentsMerge(false)
    expect((await call('merge_readiness')).json()).toMatchObject({
      isReady: true,
      agent_merge_allowed: false,
      may_merge: false,
      reason: 'mergeable and CI green, but a human merges in this repository',
    })
    for (const auto of [false, true]) {
      expect((await call('merge_pr', { auto })).isError).toBe(true)
    }
    expect(asked()).not.toContain('merge')
  })
})

describe('an agent that may merge', () => {
  test('merges the commit whose readiness was read, and no newer one', async () => {
    await letAgentsMerge(true)
    expect((await call('merge_pr')).json()).toMatchObject({ merged: true })
    expect(worker.calls.at(-1)).toMatchObject({
      route: 'merge',
      body: { pr: PR, head: HEAD, isAuto: false },
    })
  })
})

describe('a read-only key', () => {
  const reply = { id: 'wf_7c1e', kind: 'fixed', message: 'In abcdef1.' }

  test.each([
    ['merge_pr', {}],
    ['reply_to_finding', reply],
    ['request_review', {}],
  ])('%s changes nothing', async (tool, args) => {
    await letAgentsMerge(true)
    expect((await call(tool, args, { ...LOOP_KEY, scope: 'read' })).isError).toBe(true)
    expect(asked()).toEqual([])
  })
})
