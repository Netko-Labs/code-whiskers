import { beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { type LoopLayer, repository } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { fakeWorker, HEAD, NEWER, status } from './shared/fake-worker'
import { call, PR, seedCheckout } from './shared/mcp-client'

const READY = {
  head: HEAD,
  isReady: true,
  isOpen: true,
  isCurrentHead: true,
  verdict: 'mergeable',
  ci: 'green',
}

const worker = fakeWorker()

beforeEach(async () => {
  await seedCheckout()
  await db.update(repository).set({ isAgentMergeAllowed: true })
})

const layer = (number: number, patch: Partial<LoopLayer> = {}): LoopLayer => ({
  ...READY,
  pr: `acme-labs/checkout#${number}`,
  isInLayerAbove: true,
  ...patch,
})

/** #418 is the third layer of a stack, on #416 and #417. */
function stacked(
  lowest: Partial<LoopLayer> = {},
  own: object = {},
  middle: Partial<LoopLayer> = {},
) {
  const lacksNothing = (patch: object) => Object.keys(patch).length === 0
  worker.answers('readiness', () => ({
    ...READY,
    isReady: [lowest, middle, own].every(lacksNothing),
    ...own,
    stack: {
      number: 119,
      position: 3,
      base: 'main',
      below: [
        layer(416, { isReady: lacksNothing(lowest), ...lowest }),
        layer(417, { isReady: lacksNothing(middle), ...middle }),
      ],
    },
  }))
}
const readiness = async () => (await call('merge_readiness')).json()

describe('merge_readiness of a layer', () => {
  test('says where it stands, and what is merged with it', async () => {
    stacked()
    expect(await readiness()).toMatchObject({
      may_merge: true,
      stack: { number: 119, position: 3, base: 'main', below: ['#416 is ready', '#417 is ready'] },
      reason:
        'mergeable, CI green, and this repository lets agents merge; merging it also merges #416 and #417 below it',
    })
  })

  test.each<[string, Partial<LoopLayer>]>([
    ['has an open blocker: fix it there', { verdict: 'needs_changes' }],
    [
      'has the verdict needs_changes, and 2 of 9 sections could not be reviewed (src/api.ts)',
      {
        verdict: 'needs_changes',
        incomplete: { skipped: 2, total: 9, reason: 'no_answer', files: ['src/api.ts'] },
      },
    ],
    ['was handed to a person by its review: stop, and hand it over', { verdict: 'needs_human' }],
    ['has no verdict on its newest commit: wait_for_review', { isCurrentHead: false }],
    [
      'has no verdict on its newest commit: wait_for_review',
      { isCurrentHead: false, verdict: null },
    ],
    ['has failing CI: build; fix it there', { ci: 'failing', failingChecks: ['build'] }],
    ['has CI still running: e2e', { ci: 'pending', pendingChecks: ['e2e'] }],
    // Its newest push is less than a minute old: nothing has begun that could be named.
    ['has CI that has not begun or is still running', { ci: 'pending', pendingChecks: [] }],
    ['has something failing or still running that GitHub does not name', { ci: 'unknown' }],
    ['is a draft: mark it ready for review', { isOpen: false, pullState: 'draft' }],
    ['was closed and not merged', { isOpen: false, pullState: 'closed' }],
    ['has commits the layer above it lacks: rebase', { isInLayerAbove: false }],
  ])('names the layer below that holds it: it %s', async (problem, patch) => {
    stacked(patch)
    const answer = await readiness()
    expect(answer.may_merge).toBe(false)
    expect(answer.reason).toStartWith(`#416 below it ${problem}`)
    expect(answer.stack.below).toEqual([
      expect.stringContaining(`#416 ${problem}`),
      '#417 is ready',
    ])
    expect((await call('merge_pr')).text).toStartWith(`Not merged: #416 below it ${problem}`)
  })

  test('names the lowest first when more than one holds it, for a fix goes up from there', async () => {
    stacked({ ci: 'failing', failingChecks: ['build'] }, {}, { verdict: 'blocked' })
    const { reason, stack } = await readiness()
    expect(reason).toStartWith('#416 below it has failing CI: build')
    expect(stack.below[1]).toStartWith('#417 has an open blocker')
  })

  test('says what it lacks itself too', async () => {
    stacked({ verdict: 'blocked' }, { verdict: 'needs_changes' })
    expect((await readiness()).reason).toEndWith('above it; and here the verdict is needs_changes')
    stacked({ verdict: 'blocked' }, { isCurrentHead: false })
    worker.answers('status', () => status({ head: NEWER }))
    expect((await readiness()).reason).toEndWith('; and here the newest push is being reviewed')
    const running = { ci: 'pending', pendingChecks: ['e2e'] }
    worker.answers('readiness', () => ({ ...READY, isReady: false, ...running }))
    expect((await readiness()).reason).toBe('CI is still running: e2e')
  })

  test('that is merged or closed says that alone', async () => {
    stacked({ verdict: 'blocked' }, { isOpen: false, pullState: 'closed' })
    expect((await readiness()).reason).toBe('the pull request is closed')
  })
})

test('review_status of a mergeable layer sends on to what knows those below it', async () => {
  const next = async (openLayersBelow?: number) => {
    const done = { state: 'completed', reviewedHead: HEAD, verdict: 'mergeable' } as const
    worker.answers('status', () => status({ ...done, openLayersBelow }))
    return (await call('review_status')).json().next
  }
  expect(await next(1)).toEndWith(
    'Call merge_readiness: merging it merges the open layers below it too, and each has to be ready.',
  )
  expect(await next(0)).toContain('Call merge_pr')
  // A worker from before stacks leaves it out.
  expect(await next()).toContain('Call merge_pr')
})

describe('merge_pr of a layer', () => {
  const merged = async () => {
    const { isError, json } = await call('merge_pr')
    expect(isError).toBe(false)
    return json()
  }

  test('names all that were merged', async () => {
    stacked()
    const pullRequests = [416, 417, 418].map((number) => `acme-labs/checkout#${number}`)
    worker.answers('merge', () => ({ merged: true, sha: NEWER, pullRequests }))
    expect(await merged()).toEqual({ merged: true, sha: NEWER, pullRequests, pr: PR })
    expect(worker.calls.at(-1)?.body).toEqual({ pr: PR, isAuto: false, head: HEAD })
  })

  test('is waited for while whiskers asks GitHub about every layer, twice', async () => {
    stacked()
    worker.answers('merge', () => ({ merged: true, sha: NEWER, pullRequests: [] }))
    // The spy of another file may still be there, with all that it saw.
    const waiting = spyOn(AbortSignal, 'timeout').mockClear()
    await merged()
    expect(waiting.mock.calls).toEqual([[40_000], [40_000]])
    waiting.mockRestore()
  })

  test('that is not merged yet is no refusal, and says what to do', async () => {
    const underWay = { merged: false, isInQueue: true, note: 'it is in the merge queue' }
    stacked()
    worker.answers('merge', () => underWay)
    expect(await merged()).toEqual({ ...underWay, pr: PR })
    worker.answers('readiness', () => ({ ...READY, canReadStatuses: false }))
    expect((await merged()).note).toStartWith('it is in the merge queue; commit statuses could not')
  })

  test('is left to GitHub before its reviews are done, but not past what no waiting changes', async () => {
    const left = { isAutoMerge: true, method: 'squash', note: 'with every open layer below it' }
    worker.answers('merge', () => left)
    worker.answers('status', () => status())
    for (const lowest of [{ isCurrentHead: false }, { verdict: 'needs_changes' }]) {
      stacked(lowest)
      expect((await call('merge_pr', { auto: true })).json()).toEqual({ ...left, pr: PR })
    }
    const asked = worker.calls.filter(({ route }) => route === 'merge').length
    const barred: [Partial<LoopLayer>, string][] = [
      [{ verdict: 'needs_human' }, 'was handed to a person by its review: stop'],
      [{ isOpen: false, pullState: 'draft' }, 'is a draft: mark it ready for review'],
      [{ ci: 'failing', failingChecks: ['build'] }, 'has failing CI: build; fix it there'],
    ]
    for (const [lowest, problem] of barred) {
      stacked(lowest)
      const { text } = await call('merge_pr', { auto: true })
      expect(text).toStartWith(`Not merged: #416 below it ${problem}`)
    }
    expect(worker.calls.filter(({ route }) => route === 'merge')).toHaveLength(asked)
  })
})
