import { describe, expect, test } from 'bun:test'
import { runMention } from '../../src/mentions'
import { receivePullRequest } from '../../src/review'
import {
  allDone,
  allReviews,
  change,
  eventOf,
  github,
  model,
  modelAsked,
  openPull,
  statuses,
  studio,
  useFakeWorld,
} from './support'

useFakeWorld()

const ROOT = {
  id: 6,
  path: 'src/cart.ts',
  startLine: null,
  line: 11,
  isOutdated: false,
  body: 'Why the slice?',
  author: 'mina',
  finding: null,
}
const ask = (commentId: number, isReviewComment: boolean) =>
  runMention(
    { owner: 'acme', repo: 'shop', prNumber: 1 },
    { author: 'ana', body: '@code-whiskers review', thread: isReviewComment ? ROOT : null },
    { commentId, isReviewComment },
  )

const replies = () => github.comments.filter(({ body }) => !body.includes('Merge brief'))

describe('@code-whiskers review', () => {
  test('reads the whole diff of a push that was already reviewed', async () => {
    const pull = openPull()
    await receivePullRequest(eventOf(pull, 'opened'), 'push')
    await allDone()
    await ask(5, false)
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'a:completed'])
    expect((await allReviews()).at(-1)).toMatchObject({ round: 1, diffScope: 'full' })
    expect(replies()).toEqual([])
  })

  test('says nothing while that push is being reviewed: its check shows it', async () => {
    model.hold()
    await receivePullRequest(eventOf(openPull(), 'opened'), 'push')
    await modelAsked(1)
    await ask(5, false)
    model.release()
    await allDone()
    expect(replies()).toEqual([])
    expect(await statuses()).toEqual(['a:completed'])
  })

  test('says why no review is coming, where it was asked', async () => {
    const pull = openPull()
    studio.pause('acme/shop')
    await ask(5, false)
    studio.resumeAll()
    change(pull, { state: 'closed' })
    await ask(6, true)
    expect(replies()).toEqual([
      {
        number: 1,
        body: '@ana Reviews are paused for this repository. Ask again once they are resumed.',
      },
      { number: 1, body: 'This pull request is closed.' },
    ])
    expect(github.calls).toContain('POST /repos/acme/shop/issues/1/comments')
    expect(github.calls).toContain('POST /repos/acme/shop/pulls/1/comments/6/replies')
    expect(await allReviews()).toEqual([])
  })
})
