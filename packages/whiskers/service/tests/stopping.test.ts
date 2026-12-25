import { afterEach, beforeEach, describe, expect, mock, setSystemTime, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { postAgentReply } from '../src/agent-replies'
import { applyDecision, stopReviews } from '../src/review'
import { POSTING_PATIENCE_MS } from '../src/review/run/constants'
import { acceptReviews } from '../src/review/run/flights'
import { isBusy } from '../src/shared/busy'
import { CART, CART_DIFF, cartFile, SKIPS } from './support/cart'
import { contract } from './support/contract'
import { eventually } from './support/eventually'
import { holdCall } from './support/github'
import { typeInConversation, typeOnThread } from './support/mention'
import { fakeMentionModel } from './support/model'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { scan } from './support/scan'
import { commentIdOf, lastWordOn, resolveAs, threadOn } from './support/threads'

let pull: PullRequest
/** Lets every model answer that has not yet. */
let hurry: () => void

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.files = { [CART]: cartFile() }
  pull.raises = () => [SKIPS]
  await reviewPush(pull)
  hurry = () => {}
})
afterEach(async () => {
  acceptReviews()
  setSystemTime()
  // What a stop cuts short would end with its process, and this one goes on.
  hurry()
  await eventually(() => expect(isBusy()).toBe(false))
  mock.restore()
})

const lastWord = () => lastWordOn(pull)
const FIX = '{"explanation":"Sums all.","suggestion":"total()"}'

/** A model that takes its time, until told to answer. */
function slowModel(answer: string) {
  const { promise, resolve } = Promise.withResolvers<string>()
  const asked = fakeMentionModel(() => promise)
  hurry = () => resolve(answer)
  return {
    isAsked: () => eventually(() => expect(asked).toHaveLength(1)),
    answers: () => resolve(answer),
  }
}

/** Somebody reacts to the finding. */
function react(content: 'rocket' | 'confused') {
  const on = commentIdOf(threadOn(pull).root.nodes[0]?.url ?? '')
  pull.reacted.push({ on, content, by: 'ana' })
}

/** The worker stops, and the time it has is over before the model answers. */
async function stopTooEarly() {
  const clock = setInterval(() => setSystemTime(Date.now() + POSTING_PATIENCE_MS), 20)
  await stopReviews()
  clearInterval(clock)
}

describe('a worker that stops', () => {
  test('first counts the decision it has begun to count', async () => {
    resolveAs('ana', threadOn(pull))
    void applyDecision(REF)
    await stopReviews()
    expect((await contract())?.verdict).toBe('mergeable')
    expect(pull.checks.at(-1)?.conclusion).toBe('success')
  })

  test('first answers a question it has begun to answer', async () => {
    const model = slowModel('The first item is a header.')
    void typeInConversation(REF, 'why?')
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
    await postAgentReply({ pr: REF, id, ...asked })
    await model.isAsked()
    const stopped = stopReviews()
    model.answers()
    await stopped
    expect(lastWord()).toContain('Start the sum at the first item.')
  })

  test('first writes the fix a reaction asked for', async () => {
    const model = slowModel(FIX)
    react('rocket')
    void scan()
    await model.isAsked()
    const stopped = stopReviews()
    model.answers()
    await stopped
    expect(lastWord()).toContain('```suggestion')
  })

  test('leaves a reaction it has not acted on to the next one', async () => {
    const asked = fakeMentionModel(() => FIX)
    react('rocket')
    const said = threadOn(pull).latest.nodes.length
    await stopReviews()
    await scan()
    expect(threadOn(pull).latest.nodes).toHaveLength(said)

    acceptReviews()
    await scan()
    expect(asked).toHaveLength(1)
    expect(lastWord()).toContain('```suggestion')
  })
})

describe('a worker that stops before the model has answered', () => {
  const CutShort = 'the worker was replaced in the middle of it. In a minute, ask again'
  const ignoring = (work: Promise<unknown>) => void work.catch(() => undefined)

  test('says so where a command was typed, and how to ask again', async () => {
    const model = slowModel('too late')
    ignoring(typeOnThread(REF, threadOn(pull), 'fix'))
    await model.isAsked()
    await stopTooEarly()
    expect(lastWord()).toBe(`No fix was written: ${CutShort} with \`@code-whiskers fix\`.`)
  })

  test('says so in the conversation', async () => {
    const model = slowModel('too late')
    ignoring(typeInConversation(REF, 'why?'))
    await model.isAsked()
    await stopTooEarly()
    expect(pull.comments.at(-1)?.body).toBe(`@ana The question was not answered: ${CutShort}.`)
  })

  test('says so to the coding agent that disagreed, and counts it as a try', async () => {
    const model = slowModel('too late')
    const id = (await contract())?.blockers[0]?.id ?? ''
    const objection = { kind: 'disagree', message: 'It is a header.', agent: 'laptop' } as const
    await postAgentReply({ pr: REF, id, ...objection })
    await model.isAsked()
    await stopTooEarly()
    expect(lastWord()).toStartWith('The finding was not checked again and stays open: the worker')
    expect(lastWord()).toEndWith('<!-- whiskers-ruling failed round=1 -->')
  })

  test('does not say that a finding stands which the console has as dismissed', async () => {
    const answer = await holdCall((route) => route.endsWith('/replies'))
    hurry = answer.release
    ignoring(typeOnThread(REF, threadOn(pull), 'ignore'))
    await eventually(() => expect(answer.isOnItsWay()).toBe(true))
    await stopTooEarly()
    expect(threadOn(pull).isResolved).toBe(true)
    expect(lastWord()).toBe(
      `The finding may not have been dismissed: ${CutShort} with \`@code-whiskers ignore\`.`,
    )
  })

  test('says so of a 🚀, which nobody takes up again', async () => {
    const model = slowModel('too late')
    react('rocket')
    ignoring(scan())
    await model.isAsked()
    await stopTooEarly()
    expect(lastWord()).toStartWith(`No fix was written: ${CutShort}`)
  })

  test('says nothing of a 😕, which the next worker answers', async () => {
    const model = slowModel('too late')
    react('confused')
    const said = threadOn(pull).latest.nodes.length
    ignoring(scan())
    await model.isAsked()
    await stopTooEarly()
    expect(threadOn(pull).latest.nodes).toHaveLength(said)
  })
})
