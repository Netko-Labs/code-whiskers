import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision } from '../src/review'
import { fetchPrConversation } from '../src/review/github'
import * as client from '../src/review/github/client'
import { CART_DIFF, nameOf, SKIPS } from './support/cart'
import { refuseCalls } from './support/github'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'

const UNREAD_MEMORY = 'Team memory was not read: the CodeWhiskers console did not answer'

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
})
afterEach(() => mock.restore())

describe('a review the console gave no notes for', () => {
  beforeEach(async () => {
    pull.unanswered = ['memory']
    pull.raises = () => [SKIPS]
    const { review } = await reviewPush(pull)
    expect(review.remarks).toEqual([expect.stringContaining(UNREAD_MEMORY)])
  })

  test('says so on the pull request, and still when a decision changes the verdict', async () => {
    expect(pull.reviews.at(-1)?.body).toContain(`_${UNREAD_MEMORY}`)
    pull.dismissed = [nameOf(SKIPS)]
    await applyDecision(REF)
    expect(pull.checks.at(-1)?.output.title).toStartWith('Ready to merge')
    expect(pull.checks.at(-1)?.output.summary).toContain(UNREAD_MEMORY)
  })

  test('goes on saying so while pushes leave nothing to read, and stops when it answers', async () => {
    pull.head = 'aaaaaaa2'
    pull.unanswered = []
    expect((await reviewPush(pull)).review.remarks).toEqual([
      expect.stringContaining(UNREAD_MEMORY),
    ])
    pull.head = 'aaaaaaa3'
    pull.delta = CART_DIFF
    expect((await reviewPush(pull)).review.remarks).toEqual([])
  })
})

describe('a review says on the pull request', () => {
  const told = async (remark: string) => {
    const { review } = await reviewPush(pull)
    expect(review.remarks).toEqual([expect.stringContaining(remark)])
    expect(pull.reviews.at(-1)?.body).toContain(remark)
  }

  test.each([
    ['/git/trees/', 'conventions were not read: GitHub did not answer'],
    ['/issues/{issue_number}/comments', 'was not read in full: GitHub did not answer'],
  ])('what GitHub did not give it: %s', async (path, remark) => {
    await refuseCalls((route) => route.startsWith('GET') && route.includes(path), 502)
    await told(remark)
  })

  test('that the description was too long', async () => {
    pull.body = '## Why\n\nTotals were off by one item. '.repeat(400)
    await told('Left out of what the reviewer was told: part of the pull request’s description.')
  })
})

test('a pull request with hundreds of comments is read from its newest ones', async () => {
  const pages: Record<number, string[]> = {
    1: ['oldest'],
    2: ['old'],
    3: ['newer'],
    4: ['newest'],
  }
  const link =
    '<https://api.github.com/x?page=2>; rel="next", <https://api.github.com/x?per_page=100&page=4>; rel="last"'
  const asked: Record<string, unknown>[] = []
  const request = async (route: string, params: Record<string, unknown>) => {
    asked.push({ route, ...params })
    if (route.includes('/pulls/')) {
      if (route.endsWith('/comments')) throw new Error('GitHub is away')
      return { data: [], headers: {} }
    }
    const data = (pages[Number(params.page)] ?? []).map((body) => ({ body, user: null }))
    return { data, headers: { link } }
  }
  spyOn(client, 'octokitFor').mockResolvedValue({ request } as never)
  const conversation = await fetchPrConversation(REF)
  expect(conversation.discussion.map(({ body }) => body)).toEqual(['newer', 'newest'])
  expect(conversation.isUnread).toBe(true)
  expect(asked.find(({ route }) => String(route).endsWith('{pull_number}/comments'))).toMatchObject(
    {
      direction: 'desc',
    },
  )
})
