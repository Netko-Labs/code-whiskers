import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { replyWhereAsked } from '../src/review'
import { CART, CART_DIFF, CART_LINES, SKIPS } from './support/cart'
import { refuseCalls } from './support/github'
import { rootOf, runTyped, typeInConversation, typeOnThread } from './support/mention'
import { fakeMentionModel } from './support/model'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { sayOn, threadNode } from './support/threads'

const ONE_COMMENT = 'GET /repos/{owner}/{repo}/pulls/comments/{comment_id}'
const WRITTEN = JSON.stringify({ explanation: 'Sums every item.', suggestion: null })

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.files[CART] = [...Array(10).keys(), ...CART_LINES].join('\n')
  pull.raises = () => [SKIPS]
  await reviewPush(pull)
})
afterEach(() => mock.restore())

const finding = () => {
  const [node] = pull.threads
  if (!node) throw new Error('no thread')
  return node
}

/** Beyond what the pull request counts to: two comments with one number share their answers. */
const ANAS_COMMENT = 80_000

/** A conversation `ana` opens on a line herself, with these words. */
function openedByAna(words: string) {
  const node = threadNode({
    id: 'PRRT_ana',
    comment: ANAS_COMMENT,
    file: CART,
    line: 12,
    title: 'x',
  })
  const root = { author: { login: 'ana' }, body: words, url: node.latest.nodes[0]?.url ?? '' }
  Object.assign(node.root.nodes[0] ?? {}, root)
  Object.assign(node.latest.nodes[0] ?? {}, root)
  pull.threads.push(node)
  return node
}

const inConversation = () => pull.comments.filter(({ body }) => !body.includes('Merge brief'))

const COMMANDS: [string, string][] = [
  ['fix', 'Sums every item.'],
  ['remember rule: money is integer cents', 'Remembered as a rule'],
  ['ignore', 'Dismissed — not raised again on `acme/shop`.'],
  ['why is that wrong?', 'The first item is a header.'],
]
const answers = () =>
  fakeMentionModel((asked) =>
    asked.includes('what to fix') || asked.includes('to fix what')
      ? WRITTEN
      : 'The first item is a header.',
  )

describe('a command typed as a reply under a finding', () => {
  test.each(COMMANDS)('%s: is answered there once', async (words, answer) => {
    const asked = answers()
    const before = finding().latest.nodes.length
    await typeOnThread(REF, finding(), words)
    const said = finding().latest.nodes.slice(before + 1)
    expect(said).toHaveLength(1)
    expect(said[0]?.body).toContain(answer)
    expect(asked.length).toBeLessThan(2)
    expect(inConversation()).toEqual([])
  })

  test('looks the thread up once, whatever the command', async () => {
    answers()
    for (const [words] of COMMANDS) {
      const before = pull.github.to(ONE_COMMENT).length
      await typeOnThread(REF, finding(), words)
      expect(pull.github.to(ONE_COMMENT)).toHaveLength(before + 1)
    }
  })

  test('is told of the finding as a person reads it: no reactions hint, nothing hidden', async () => {
    const asked = answers()
    await typeOnThread(REF, finding(), 'why?')
    expect(asked[0]).toContain(SKIPS.title)
    expect(asked[0]).toContain(`Thread on ${CART}:11, opened by code-whiskers`)
    expect(asked[0]).not.toContain('to dismiss')
    expect(asked[0]).not.toContain('<!--')
  })

  test('hears that the lines are not what they were', async () => {
    finding().isOutdated = true
    const asked = answers()
    await typeOnThread(REF, finding(), 'why?')
    expect(asked[0]).toContain('those lines have changed since')
  })
})

describe('a command that opens the conversation on a line', () => {
  test.each(COMMANDS.filter(([words]) => words !== 'ignore'))(
    '%s: is answered there, without a lookup',
    async (words, answer) => {
      const asked = answers()
      const node = openedByAna(`@code-whiskers ${words}`)
      await runTyped(REF, node)
      expect(node.latest.nodes).toHaveLength(2)
      expect(node.latest.nodes.at(-1)?.body).toContain(answer)
      expect(pull.github.to(ONE_COMMENT)).toEqual([])
      if (asked[0]) expect(asked[0]).toContain(CART)
    },
  )

  test('ignore: says where it belongs', async () => {
    const node = openedByAna('@code-whiskers ignore')
    await runTyped(REF, node)
    expect(node.latest.nodes.at(-1)?.body).toStartWith('Reply `ignore` on one of my review')
    expect(pull.toStudio).toEqual([])
  })
})

describe('a command typed in the conversation', () => {
  test.each(COMMANDS)('%s: is answered there', async (words) => {
    answers()
    await typeInConversation(REF, words)
    expect(inConversation()).toHaveLength(1)
    expect(finding().latest.nodes).toHaveLength(1)
  })
})

describe('an answer to a reply', () => {
  const say = (isAgent: boolean) =>
    replyWhereAsked(REF, { author: 'ana', isAgent, thread: rootOf(finding()) }, 'Done.')

  test.each([404, 422])('goes to the conversation once the thread is gone: %d', async (status) => {
    await refuseCalls((route) => route.endsWith('/replies'), status)
    await say(false)
    expect(inConversation().map(({ body }) => body)).toEqual(['@ana Done.'])
  })

  test('goes nowhere else while GitHub is away, or when a coding agent asked', async () => {
    const isBack = await refuseCalls((route) => route.endsWith('/replies'), 502)
    await expect(say(false)).rejects.toThrow()
    isBack()
    await refuseCalls((route) => route.endsWith('/replies'), 404)
    await expect(say(true)).rejects.toThrow()
    expect(inConversation()).toEqual([])
  })
})

describe('the thread of a mention', () => {
  test('names the finding only when the reviewer raised it', () => {
    expect(rootOf(finding()).finding).toBe(SKIPS.title)
    expect(rootOf(openedByAna(finding().root.nodes[0]?.body ?? '')).finding).toBeNull()
  })

  test('is the comment itself where the one that opened it was deleted', async () => {
    answers()
    const node = finding()
    sayOn(node, { by: 'ana', association: 'OWNER', body: '@code-whiskers why?' })
    pull.threads = []
    await runTyped(REF, node)
    expect(pull.comments.at(-1)?.body).toBe('@ana The first item is a header.')
  })
})
