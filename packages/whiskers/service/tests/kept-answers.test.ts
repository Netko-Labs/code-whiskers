import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { answerAgent } from '../src/agent-replies/answer'
import { getPullRequestContract } from '../src/queries'
import { CART, CART_DIFF, CART_LINES, SKIPS } from './support/cart'
import { refuseCalls } from './support/github'
import { typeInConversation, typeOnThread } from './support/mention'
import { fakeMentionModel } from './support/model'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { scan } from './support/scan'
import { commentIdOf } from './support/threads'

const FIX = JSON.stringify({ explanation: 'Sums every item.', suggestion: 'total()' })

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

const thread = () => {
  const [node] = pull.threads
  if (!node) throw new Error('no thread')
  return node
}
const lastWord = () => thread().latest.nodes.at(-1)?.body
/** GitHub takes no comment for a while. */
const refuseComments = () =>
  refuseCalls((route) => route.startsWith('POST') && /comments$|replies$/.test(route), 502)

describe('what a model wrote and GitHub did not take', () => {
  test('is the answer when the same is asked again, without another call', async () => {
    const asked = fakeMentionModel((text) =>
      text.includes('what a review comment says') ? FIX : 'The first item is a header.',
    )
    const accept = await refuseComments()
    await expect(typeOnThread(REF, thread(), 'fix')).rejects.toThrow('502')
    await expect(typeInConversation(REF, 'is this safe?')).rejects.toThrow('502')
    expect(asked).toHaveLength(2)
    accept()
    await typeOnThread(REF, thread(), 'fix')
    await typeInConversation(REF, 'is this safe?')
    expect(asked).toHaveLength(2)
    expect(lastWord()).toStartWith('Sums every item.')
    expect(pull.comments.at(-1)?.body).toContain('The first item is a header.')
  })

  test('after a 😕 is posted by the next scan', async () => {
    const asked = fakeMentionModel(() => 'The first item is a header.')
    const on = commentIdOf(thread().root.nodes[0]?.url ?? '')
    pull.reacted.push({ on, content: 'confused', by: 'ana' })
    const accept = await refuseComments()
    await scan()
    accept()
    await scan()
    expect(asked).toHaveLength(1)
    expect(lastWord()).toStartWith('The first item is a header.')
  })

  test('to a coding agent that disagreed is what it hears the next time', async () => {
    const reason = 'Line 11 slices the first item away.'
    const asked = fakeMentionModel(() => JSON.stringify({ ruling: 'stands', reason }))
    const contract = await getPullRequestContract(REF.owner, REF.repo, REF.prNumber)
    const [finding] = contract?.blockers ?? []
    if (!finding) throw new Error('no blocker')
    const threadId = commentIdOf(String(finding.thread))
    const said = { agent: 'laptop', message: 'The first item is a header.' }
    const objection = { kind: 'disagree', finding, threadId, replyId: null, round: 1, ...said }
    const accept = await refuseComments()
    await answerAgent(REF, { ...objection, kind: 'disagree' })
    accept()
    await answerAgent(REF, { ...objection, kind: 'disagree' })
    expect(asked).toHaveLength(1)
    expect(lastWord()).toStartWith(`**Stands.** ${reason}`)
  })
})
