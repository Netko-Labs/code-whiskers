import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { postAgentReply } from '../src/agent-replies'
import { runMention } from '../src/mentions'
import { getPullRequestContract } from '../src/queries'
import { scanPullRequest } from '../src/reactions/scan'
import { applyDecision, stopReviews } from '../src/review'
import { acceptReviews } from '../src/review/run/flights'
import { CART_DIFF, SKIPS } from './support/cart'
import { eventually } from './support/eventually'
import { fakeMentionModel } from './support/model'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { commentIdOf } from './support/threads'

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
  await reviewPush(pull)
})
afterEach(() => {
  acceptReviews()
  mock.restore()
})

const contract = () => getPullRequestContract(REF.owner, REF.repo, REF.prNumber)
const thread = () => {
  const [node] = pull.threads
  if (!node) throw new Error('no thread')
  return node
}
const lastWord = () => thread().latest.nodes.at(-1)?.body
const FIX = '{"explanation":"Sums all.","suggestion":"total()"}'
const reactWithRocket = () =>
  pull.reacted.push({
    on: commentIdOf(thread().root.nodes[0]?.url ?? ''),
    content: 'rocket',
    by: 'ana',
  })

/** A model that takes its time, until told to answer. */
function slowModel(answer: string) {
  const { promise, resolve } = Promise.withResolvers<string>()
  const asked = fakeMentionModel(() => promise)
  return {
    isAsked: () => eventually(() => expect(asked).toHaveLength(1)),
    answers: () => resolve(answer),
  }
}

describe('a worker that stops', () => {
  test('first counts the decision it has begun to count', async () => {
    Object.assign(thread(), { isResolved: true, resolvedBy: { login: 'ana' } })
    void applyDecision(REF)
    await stopReviews()
    expect((await contract())?.verdict).toBe('mergeable')
    expect(pull.checks.at(-1)?.conclusion).toBe('success')
  })

  test('first answers a question it has begun to answer', async () => {
    const model = slowModel('The first item is a header.')
    const body = '@code-whiskers why?'
    const target = { commentId: null, path: null, startLine: null, line: null, body, author: 'ana' }
    void runMention(REF, target, { commentId: 501, isReviewComment: false })
    await model.isAsked()
    const stopped = stopReviews()
    model.answers()
    await stopped
    expect(pull.comments.at(-1)?.body).toContain('The first item is a header.')
  })

  test('first answers the coding agent that asked it', async () => {
    const model = slowModel('Start the sum at the first item.')
    const id = (await contract())?.blockers[0]?.id ?? ''
    const asked = { kind: 'question', message: 'Which item?', agent: 'laptop' } as const
    await postAgentReply({ pr: 'acme/shop#41', id, ...asked })
    await model.isAsked()
    const stopped = stopReviews()
    model.answers()
    await stopped
    expect(lastWord()).toContain('Start the sum at the first item.')
  })

  test('first writes the fix a reaction asked for', async () => {
    const model = slowModel(FIX)
    reactWithRocket()
    void scanPullRequest(REF)
    await model.isAsked()
    const stopped = stopReviews()
    model.answers()
    await stopped
    expect(lastWord()).toContain('```suggestion')
  })

  test('leaves a reaction it has not acted on to the next one', async () => {
    const asked = fakeMentionModel(() => FIX)
    reactWithRocket()
    const said = thread().latest.nodes.length
    await stopReviews()
    await scanPullRequest(REF)
    expect(thread().latest.nodes).toHaveLength(said)

    acceptReviews()
    await scanPullRequest(REF)
    expect(asked).toHaveLength(1)
    expect(lastWord()).toContain('```suggestion')
  })
})
