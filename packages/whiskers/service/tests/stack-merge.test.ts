import { describe, expect, setSystemTime, test } from 'bun:test'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import type { MergeOutcome } from '../src/review'
import { COUNTING_MS, MERGE_ANSWER_MS } from '../src/review/merge/constants'
import { skipWaits } from './support/clock'
import {
  asked,
  during,
  github,
  layer,
  merge,
  sha,
  useStackedGithub,
} from './support/stacked-github'

useStackedGithub()
skipWaits()

const ALL = ['acme-labs/checkout#105', 'acme-labs/checkout#106', 'acme-labs/checkout#107']
const DONE = { merged: true as const, sha: sha('9'), pullRequests: ALL }
const UNDER_WAY: MergeOutcome = {
  merged: false,
  isInQueue: false,
  note: expect.stringMatching(/^GitHub is merging it.*ask merge_readiness in a minute/),
}
const TOO_SLOW = 'nothing was merged; call again in a minute, or merge a lower layer first'

const states = () => github.layers.map(({ state }) => state)
const orders = () => asked(/^PUT \/pulls\/\d+\/merge-async$/).map(({ body }) => body)

describe('a layer of a stack is merged', () => {
  test('with all below it, bound to the commit that was checked, and the answer names them', async () => {
    expect(await merge()).toEqual(DONE)
    expect(states()).toEqual(['merged', 'merged', 'merged'])
    const order = { sha: sha('c'), merge_action: 'default', merge_method: 'squash' }
    expect(orders()).toEqual([order])
    expect(asked(/^PUT .*\/merge$/)).toEqual([])
  })

  test('without those above it', async () => {
    expect(await merge(106)).toMatchObject({ pullRequests: ALL.slice(0, 2) })
    expect(states()).toEqual(['merged', 'merged', 'open'])
  })

  test('the way the branch wants it where the whole stack goes', async () => {
    const parameters = { allowed_merge_methods: ['rebase', 'merge'] }
    github.rules = [{ type: 'pull_request', parameters }]
    github.history = []
    expect(await merge()).toEqual({ error: expect.stringContaining('allows merge, rebase and') })
    github.rules = [{ type: 'pull_request', parameters: { allowed_merge_methods: ['rebase'] } }]
    expect(await merge()).toEqual(DONE)
    expect(orders()).toMatchObject([{ merge_method: 'rebase' }])
    expect(new Set(asked(/\/rules\/branches\//).map(({ route }) => route))).toEqual(
      new Set(['GET /rules/branches/main']),
    )
  })

  test('in more time than a call has, and a second call finds the first', async () => {
    github.slowness = 100
    expect(await merge()).toEqual(UNDER_WAY)
    expect(await merge()).toEqual(UNDER_WAY)
    expect(states()).toEqual(['open', 'open', 'open'])
    github.slowness = 2
    expect(await merge()).toEqual(DONE)
    // Studio had asked when it was still open.
    expect(await merge()).toEqual({ ...DONE, pullRequests: ALL.slice(2) })
  })

  test('or refused after its call has ended, and the next one says why before it begins another', async () => {
    github.slowness = 100
    github.refusal = 'At least 1 approving review is required'
    expect(await merge()).toEqual(UNDER_WAY)
    github.slowness = 0
    github.isUnderWay = false
    during(/^PUT /, () => {
      github.slowness = 100
    })
    expect(await merge()).toEqual({
      error: expect.stringMatching(/^GitHub refused the merge an earlier call .*approving review/),
    })
    expect(orders()).toHaveLength(1)
    expect(await merge()).toEqual(UNDER_WAY)
    expect(orders()).toHaveLength(2)
    // A push has a merge of its own, whatever became of the one before it.
    Object.assign(github, { slowness: 0, isUnderWay: false, refusal: null })
    layer(107).head = sha('d')
    await db
      .update(reviewTable)
      .set({ headSha: sha('d') })
      .where(eq(reviewTable.prNumber, 107))
    during(/^PUT /, () => {
      github.refusal = 'Head branch is out of date'
    })
    expect(await merge()).toEqual({ error: 'GitHub refused the merge: Head branch is out of date' })
  })

  test('by the call before, while this one still checks, and that is no refusal', async () => {
    during(/^POST \/graphql/, () => {
      for (const one of github.layers) one.state = 'merged'
    })
    expect(await merge()).toEqual(DONE)
    expect(orders()).toEqual([])
  })

  test('by the call before, though GitHub is too slow to say so of those below it', async () => {
    during(/^GET \/stacks/, () => {
      setSystemTime(new Date(Date.now() + MERGE_ANSWER_MS))
      for (const one of github.layers) one.state = 'merged'
      throw new TypeError('fetch failed')
    })
    expect(await merge()).toEqual({ ...DONE, pullRequests: ALL.slice(2) })
  })

  test('once, though the answer to it got lost', async () => {
    github.losses = 1
    expect(await merge()).toEqual(DONE)
    expect(orders()).toHaveLength(2)
  })

  test('for all we know, when GitHub gives no answer twice', async () => {
    github.losses = 2
    expect(await merge()).toMatchObject({
      merged: false,
      note: expect.stringContaining('before you try again'),
    })
  })
})

describe('nothing of a stack is merged', () => {
  const nothing = async (error: string) => {
    expect(await merge()).toEqual({ error: expect.stringContaining(error) })
    expect(states()).not.toContain('merged')
  }

  test('while a layer below is not ready', async () => {
    await db
      .update(reviewTable)
      .set({ loopVerdict: 'blocked' })
      .where(eq(reviewTable.prNumber, 105))
    await nothing('#105 below it is not ready')
    expect(orders()).toEqual([])
  })

  test('when one below it is pushed to after it was checked', async () => {
    // While people's decisions are counted.
    during(/^POST \/graphql/, () => {
      layer(105).head = sha('e')
    })
    await nothing('#105 below it: a newer commit was pushed after the review')
    expect(orders()).toEqual([])
  })

  test('when somebody merged one below it alone in the meantime: GitHub rebases the rest first', async () => {
    during(/^POST \/graphql/, () => {
      layer(105).state = 'merged'
    })
    expect(await merge()).toEqual({
      error: expect.stringContaining('#105 below it: it was merged a moment ago; call again in a'),
    })
    expect(orders()).toEqual([])
  })

  test('when one below it is pushed to after GitHub was asked to merge', async () => {
    during(/^PUT /, () => {
      layer(105).head = sha('e')
    })
    await nothing('GitHub refused the merge: The stack is not linear')
  })

  test('when the layer itself is pushed to, before or after', async () => {
    expect(await merge(107, { head: sha('e') })).toMatchObject({
      error: expect.stringContaining('a newer commit was pushed'),
    })
    during(/^PUT /, () => {
      layer(107).head = sha('e')
    })
    await nothing('GitHub refused the merge: Head branch was modified')
  })

  test('when the time of a call is over before all is counted, and a way out is named', async () => {
    during(/^POST \/graphql/, () => {
      setSystemTime(new Date(Date.now() + MERGE_ANSWER_MS))
    })
    await nothing(TOO_SLOW)
    expect(orders()).toEqual([])
  })

  test.each([
    ['how the layers below it stand', /^GET \/rules/, /^GET \/stacks/],
    ['what people decided', /^GET \/stacks/, /^POST \/graphql/],
  ])(
    'when GitHub does not say in that time %s',
    async (_, before, silent) => {
      // Leaves the question a moment of real time, in which it hears nothing.
      during(before, () => {
        setSystemTime(new Date(Date.now() + MERGE_ANSWER_MS - 50))
      })
      const silence = Promise.withResolvers<void>()
      during(silent, () => {
        setSystemTime(new Date(Date.now() + 50))
        return silence.promise
      })
      await nothing(TOO_SLOW).finally(silence.resolve)
      expect(orders()).toEqual([])
    },
    // A question that ran on by a time of its own would say the same, long after studio hung up.
    COUNTING_MS / 2,
  )

  test('when GitHub breaks over a layer, and that is what is said', async () => {
    during(/^GET \/compare/, () => {
      throw new TypeError('fetch failed')
    })
    await expect(merge()).rejects.toThrow('fetch failed')
    expect(orders()).toEqual([])
  })

  test('over a blocker below it that somebody opened again a moment ago', async () => {
    layer(106).isDisputed = true
    await nothing('#106 below it: the verdict on this commit no longer stands')
    expect(orders()).toEqual([])
  })

  test('where GitHub holds a layer below, and it says which', async () => {
    layer(106).mergeableState = 'blocked'
    await nothing('#106 below it: GitHub blocks the merge')
    layer(106).mergeableState = 'clean'
    github.refusal = 'At least 1 approving review is required'
    await nothing('GitHub refused the merge: At least 1 approving review is required')
  })
})

test('a layer GitHub merged at another commit than the checked one is named', async () => {
  github.isCareless = true
  during(/^PUT /, () => {
    layer(105).head = sha('e')
  })
  expect(await merge()).toMatchObject({
    merged: true,
    note: expect.stringMatching(/^GitHub merged acme-labs\/checkout#105 at a commit/),
  })
})
