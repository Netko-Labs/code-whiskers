import { describe, expect, test } from 'bun:test'
import { pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { loopReadiness } from '../src/review'
import {
  asked,
  during,
  github,
  layer,
  refOf,
  sha,
  useStackedGithub,
} from './support/stacked-github'

useStackedGithub()

const ofReview = (number: number) => eq(reviewTable.prNumber, number)

async function readinessOf(number: number) {
  const readiness = await loopReadiness(refOf(number))
  if (!readiness || 'error' in readiness) throw new Error(readiness?.error ?? 'no review')
  return readiness
}

/** What holds #107 when #105 and #106 are like this. */
async function below107() {
  const { stack, ...own } = await readinessOf(107)
  expect(own).toMatchObject({ isCurrentHead: true, verdict: 'mergeable', pullState: 'open' })
  return { isReady: own.isReady, below: stack?.below ?? [] }
}

describe('a layer of a stack', () => {
  test('says which one it is, and is ready when all below it are', async () => {
    const { isReady, stack } = await readinessOf(107)
    expect(isReady).toBe(true)
    expect(stack).toMatchObject({ number: 119, position: 3, base: 'main' })
    expect(stack?.below).toMatchObject([
      { pr: 'acme-labs/checkout#105', position: 1, head: sha('a'), isReady: true },
      { pr: 'acme-labs/checkout#106', position: 2, head: sha('b'), isReady: true },
    ])
  })

  test('waits for nothing above it', async () => {
    await db.update(reviewTable).set({ loopVerdict: 'blocked' }).where(ofReview(106))
    const { isReady, stack } = await readinessOf(105)
    expect({ isReady, below: stack?.below }).toEqual({ isReady: true, below: [] })
  })

  test('is not ready over a blocker below it', async () => {
    await db.update(reviewTable).set({ loopVerdict: 'blocked' }).where(ofReview(105))
    expect(await below107()).toMatchObject({
      isReady: false,
      below: [
        { isReady: false, isCurrentHead: true, verdict: 'blocked' },
        { isReady: true, verdict: 'mergeable' },
      ],
    })
  })

  test('is not ready over a commit below it that nobody reviewed', async () => {
    await db
      .update(reviewTable)
      .set({ headSha: sha('e') })
      .where(ofReview(106))
    await db.delete(reviewTable).where(ofReview(105))
    expect(await below107()).toMatchObject({
      isReady: false,
      below: [
        { isReady: false, isCurrentHead: false, verdict: null },
        { isReady: false, isCurrentHead: false, verdict: 'mergeable' },
      ],
    })
  })

  test('is not ready over a draft, or over CI that is red or still running', async () => {
    layer(105).isDraft = true
    layer(106).runs = [{ name: 'build', conclusion: 'failure' }]
    expect(await below107()).toMatchObject({
      isReady: false,
      below: [
        { isReady: false, pullState: 'draft' },
        { isReady: false, ci: 'failing', failingChecks: ['build'] },
      ],
    })
    layer(105).isDraft = false
    layer(106).runs = [{ name: 'e2e', status: 'in_progress', conclusion: null }]
    expect(await below107()).toMatchObject({
      isReady: false,
      below: [{ isReady: true }, { isReady: false, ci: 'pending', pendingChecks: ['e2e'] }],
    })
  })

  test('is not ready when one below it got commits the next one lacks, reviewed or not', async () => {
    layer(105).head = sha('e')
    await db
      .update(reviewTable)
      .set({ headSha: sha('e') })
      .where(ofReview(105))
    const lacking = { isCurrentHead: true, verdict: 'mergeable', isInLayerAbove: false } as const
    expect(await below107()).toMatchObject({
      isReady: false,
      below: [{ ...lacking, isReady: false }, { isReady: true }],
    })
    layer(106).holds.push(sha('e'))
    expect(await below107()).toMatchObject({ isReady: true })
  })

  test('is not ready when one below it is pushed to while GitHub is asked', async () => {
    during(/GET \/pulls\/105$/, () => {
      layer(105).head = sha('e')
    })
    expect(await below107()).toMatchObject({
      isReady: false,
      below: [{ isReady: false, isCurrentHead: false, isInLayerAbove: false }, { isReady: true }],
    })
  })

  test('counts neither what was merged nor what was taken out of the stack', async () => {
    layer(105).state = 'merged'
    expect(await below107()).toMatchObject({ isReady: true, below: [{ position: 2 }] })
    expect(asked(/GET \/pulls\/105$/)).toEqual([])
    layer(106).state = 'closed'
    layer(107).base = 'main'
    await db.update(pullRequestTable).set({ baseRef: 'main' })
    await db.update(reviewTable).set({ baseRef: 'main' })
    expect(await below107()).toEqual({ isReady: true, below: [] })
  })

  test('does not wait for one that is merged while GitHub is asked', async () => {
    during(/GET \/pulls\/105$/, () => {
      layer(105).state = 'merged'
    })
    expect(await below107()).toMatchObject({ isReady: true, below: [{ position: 2 }] })
  })

  test('counts one that was closed while its commits still go in with the next', async () => {
    layer(105).state = 'closed'
    expect(await below107()).toMatchObject({
      isReady: false,
      below: [{ isReady: false, pullState: 'closed' }, { isReady: true }],
    })
  })
})

describe('a GitHub that is slow about the layers below', () => {
  test('has more time for them than for one pull request', async () => {
    during(/GET \/stacks\//, () => Bun.sleep(550))
    expect(await loopReadiness(refOf(107), 500)).toMatchObject({ isReady: true })
  })

  test('is named as the reason in the end, with a way out', async () => {
    const silence = Promise.withResolvers<void>()
    during(/GET \/stacks\//, () => silence.promise)
    const readiness = await loopReadiness(refOf(107), undefined, 20)
    silence.resolve()
    expect(readiness).toEqual({
      error:
        'GitHub did not say whether it can be merged (no answer about the layers below it in 0.02s; merging a lower one first leaves fewer)',
    })
  })
})

test('a stack GitHub does not show is said, not taken for a ready one', async () => {
  github.layers = [layer(107)]
  during(/GET \/stacks\//, () => {
    github.layers = []
  })
  expect(await loopReadiness(refOf(107))).toEqual({
    error: expect.stringContaining('stack #119 does not list it'),
  })
})

test('a pull request that stands alone, or is merged, is not looked up in a stack', async () => {
  layer(107).state = 'merged'
  expect(await readinessOf(107)).toMatchObject({ isReady: false, pullState: 'merged' })
  github.isUnstacked = true
  expect(await readinessOf(106)).not.toHaveProperty('stack')
  expect(asked(/stacks|compare/)).toEqual([])
})
