import { beforeEach, describe, expect, test } from 'bun:test'
import type { MergeOutcome } from '../src/review'
import { octokitFor } from '../src/review/github'
import { skipWaits } from './support/clock'
import { asked, during, github, merge, sha, useStackedGithub } from './support/stacked-github'

useStackedGithub()
skipWaits()

const DIRECT: MergeOutcome = { merged: true, method: 'squash', sha: sha('9') }
const QUEUED: MergeOutcome = {
  merged: false,
  isInQueue: true,
  note: expect.stringMatching(/in the merge queue, not merged.*drops it, its timeline .* says why/),
}

describe('a branch with a merge queue', () => {
  test('gets a layer and all below it into the queue, however often that is asked', async () => {
    github.rules = [{ type: 'merge_queue' }]
    github.hasQueue = true
    // A branch nothing is merged into directly may block every pull request.
    for (const one of github.layers) one.mergeableState = 'blocked'
    expect(await merge()).toEqual(QUEUED)
    expect(await merge()).toEqual(QUEUED)
    // The queue has a method of its own.
    expect(asked(/^PUT /)[0]?.body).toEqual({ sha: sha('c'), merge_action: 'default' })
  })

  test('gets a pull request that stands alone, also when only its refusal tells of a queue', async () => {
    github.isUnstacked = true
    github.hasQueue = true
    expect(await merge(105)).toEqual(QUEUED)
    expect(asked(/^PUT /).map(({ route }) => route)).toEqual([
      'PUT /pulls/105/merge',
      'PUT /pulls/105/merge-async',
    ])
    github.rules = [{ type: 'merge_queue' }]
    github.asked = []
    expect(await merge(105)).toEqual(QUEUED)
    expect(asked(/^PUT /).map(({ route }) => route)).toEqual(['PUT /pulls/105/merge-async'])
  })
})

describe('a pull request without a stack or a queue', () => {
  beforeEach(() => {
    github.isUnstacked = true
  })

  test('goes the direct way', async () => {
    expect(await merge(105)).toEqual(DIRECT)
    expect(asked(/merge-async|stacks/)).toEqual([])
  })

  test('is asked for again when GitHub broke over it', async () => {
    during(/^PUT /, () => {
      throw new TypeError('fetch failed')
    })
    expect(await merge(105)).toEqual(DIRECT)
    expect(asked(/^PUT /)).toHaveLength(2)
  })

  test('is not repeated by Octokit, neither directly nor into a queue', async () => {
    const repeats: unknown[] = []
    const { hook } = await octokitFor('acme-labs', 'checkout')
    hook.before('request', ({ method, request }) => {
      if (method === 'PUT') repeats.push(request.retries)
    })
    github.hasQueue = true
    expect(await merge(105)).toEqual(QUEUED)
    expect(repeats).toEqual([0, 0])
  })
})
