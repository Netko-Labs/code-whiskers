import { afterEach, beforeEach, describe, expect, mock, setSystemTime, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { scanPullRequest } from '../src/reactions'
import { listReviewComments } from '../src/reactions/comments'
import { applyDecision } from '../src/review'
import { CART_DIFF, nameOf, SKIPS } from './support/cart'
import { fakeGithub } from './support/github'
import { fakeMentionModel } from './support/model'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { commentIdOf } from './support/threads'

const COMMENTS = 'GET /repos/{owner}/{repo}/pulls/{pull_number}/comments'
const PERMISSION = 'GET /repos/{owner}/{repo}/collaborators/{username}/permission'
const HOUR = 3_600_000

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
  await reviewPush(pull)
})
afterEach(() => {
  setSystemTime()
  mock.restore()
})

const finding = () => {
  const node = pull.threads[0]
  if (!node) throw new Error('no thread')
  return node
}
const reactAs = (by: string) =>
  pull.reacted.push({
    on: commentIdOf(finding().root.nodes[0]?.url ?? ''),
    content: 'confused',
    by,
  })

/** The first no is asked for once more, in case it came too early. */
async function refused() {
  await scanPullRequest(REF)
  await scanPullRequest(REF)
}

describe('a reaction that asks for nothing', () => {
  test('because of who gave it is weighed once an hour, and at once when another joins', async () => {
    const asked = fakeMentionModel(() => 'It holds.')
    reactAs('only-reads')
    await refused()
    pull.insiders.push('only-reads')
    setSystemTime(new Date(Date.now() + HOUR / 2))
    const before = pull.github.calls.length
    await scanPullRequest(REF)
    expect(pull.github.calls.slice(before).filter(({ isUnchanged }) => !isUnchanged)).toEqual([])
    expect(pull.github.to(PERMISSION)).toHaveLength(1)
    expect(asked).toEqual([])

    reactAs('ana')
    await scanPullRequest(REF)
    expect(asked).toHaveLength(1)
  })

  test('is heard later when who gave it was let in meanwhile', async () => {
    const asked = fakeMentionModel(() => 'It holds.')
    reactAs('let-in-later')
    await refused()
    pull.insiders.push('let-in-later')
    setSystemTime(new Date(Date.now() + HOUR + 1))
    await scanPullRequest(REF)
    expect(asked).toHaveLength(1)
  })

  test('because the console overruled it is not looked into every minute', async () => {
    const downvote = { createdAt: '2026-12-20T09:30:00Z', user: { login: 'ana' } }
    finding().root.nodes[0]?.reactions.nodes.push(downvote)
    await scanPullRequest(REF)
    expect(pull.toStudio.map(({ path }) => path)).toContain('findings/dismiss')
    pull.dismissed = [nameOf(SKIPS)]
    await applyDecision(REF)
    pull.dismissed = []
    await applyDecision(REF)

    await refused()
    const before = pull.github.calls.length
    await scanPullRequest(REF)
    const asked = pull.github.calls.slice(before)
    expect(asked.length).toBeGreaterThan(0)
    expect(asked.filter(({ isUnchanged }) => !isUnchanged)).toEqual([])
  })
})

describe('the comments of a pull request', () => {
  test('are read newest first, so that no finding comes without its replies', async () => {
    const all = Array.from({ length: 1_150 }, (_, at) => ({ id: at + 1, path: 'a.ts', body: '' }))
    const github = fakeGithub({
      [COMMENTS]: ({ direction, page, per_page: size }) => {
        const from = (Number(page) - 1) * Number(size)
        const sorted = direction === 'desc' ? all.toReversed() : all
        return sorted.slice(from, from + Number(size))
      },
    })
    const comments = await listReviewComments({ ...REF, prNumber: 77 })
    expect(comments.map(({ id }) => id)).toEqual(
      all
        .slice(150)
        .map(({ id }) => id)
        .toReversed(),
    )
    expect(github.to(COMMENTS)).toHaveLength(10)
  })

  test('cost nothing while nothing changes, and are never taken for old ones', async () => {
    const look = async () => {
      const before = pull.github.calls.length
      const comments = await listReviewComments(REF)
      return { comments, isUnchanged: pull.github.calls.slice(before)[0]?.isUnchanged ?? false }
    }
    const first = await look()
    expect(await look()).toEqual({ comments: first.comments, isUnchanged: true })
    reactAs('ana')
    const { comments, isUnchanged } = await look()
    expect(isUnchanged).toBe(false)
    expect(comments[0]?.reactions).toEqual({ '-1': 0, rocket: 0, confused: 1 })
  })
})
