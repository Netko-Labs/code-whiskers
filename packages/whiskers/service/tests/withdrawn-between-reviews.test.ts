import { beforeEach, describe, expect, test } from 'bun:test'
import { applyDecision, mergeBriefOf } from '../src/review'
import { allDone, allReviews, endReviews } from './review-run/support'
import { CART_LINES, ROUNDS, SKIPS } from './support/cart'
import { deliver } from './support/deliver'
import { eventually } from './support/eventually'
import { fakeMentionModel } from './support/model'
import { useOpenBlocker, withdrawn } from './support/open-blocker'
import { type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { resolveAs } from './support/threads'

const SECTION = '### What the loop withdrew (a second look found no problem)'
const KEEPS_IT = `${CART_LINES[0]} // the header`

let pull: PullRequest
const { opened, contract, thread, lastWord, reply, answerTo, disagree, push } = useOpenBlocker()

beforeEach(() => {
  pull = opened()
})

const idOf = async () => String((await contract())?.blockers[0]?.id)
const brief = async () => (await mergeBriefOf(REF))?.markdown ?? ''
const lastCheck = () => pull.checks.at(-1)?.output.summary

describe('a blocker withdrawn between two reviews', () => {
  test('is named by the contract, the check and the brief, in the round it was open in', async () => {
    pull.raises = () => []
    await push(KEEPS_IT)
    const id = await idOf()
    fakeMentionModel(() => withdrawn())
    await disagree()
    expect(await contract()).toMatchObject({
      round: 2,
      verdict: 'mergeable',
      withdrawn_since_last_round: [id],
    })
    expect(lastCheck()).toContain('1 withdrawn since last round')
    expect(await brief()).toContain(`${SECTION}\n- round 2: ${SKIPS.title}`)
  })

  test('is named by its title too when no other round had raised it', async () => {
    fakeMentionModel(() => withdrawn())
    await disagree()
    expect(await brief()).toContain(`${SECTION}\n- round 1: ${SKIPS.title}`)
    expect((await mergeBriefOf(REF))?.waived).toEqual([])
    const [review] = await allReviews()
    const answer = { how: 'withdrawn', by: 'laptop' }
    expect(review?.answered).toMatchObject([{ title: SKIPS.title, answer }])
    pull.raises = () => []
    await push(KEEPS_IT)
    expect(await contract()).toMatchObject({ round: 2, withdrawn_since_last_round: [] })
  })

  test('is named by the review that was under way when that was found', async () => {
    const id = await idOf()
    const push2 = Promise.withResolvers<void>()
    const asked = fakeMentionModel(async () => {
      await push2.promise
      return withdrawn()
    })
    const url = await reply('disagree')
    await eventually(() => expect(asked).toHaveLength(1))
    pull.raises = async () => {
      push2.resolve()
      await eventually(() => expect(lastWord()).toStartWith('**Withdrawn.**'))
      return []
    }
    const { review } = await push(KEEPS_IT)
    await answerTo(url)
    expect(review).toMatchObject({ round: 2, withdrawnSinceLastRound: [id], answered: [] })
    expect(await contract()).toMatchObject({ blockers: [], withdrawn_since_last_round: [id] })
    expect(await brief()).toContain(`${SECTION}\n- round 2: ${SKIPS.title}`)
    expect(pull.reviews.at(-1)).toMatchObject({
      body: expect.not.stringContaining('answered by you'),
    })
  })

  test('is named by a push that changed only docs and came before the verdict was counted again', async () => {
    const id = await idOf()
    const docs = { changedSince: ['README.md'], settings: { isDocsOnlySkipped: true } }
    fakeMentionModel(() => {
      Object.assign(pull, { ...docs, head: 'bbbbbbb2' })
      return withdrawn()
    })
    await disagree()
    expect(await contract()).toMatchObject({ head: 'aaaaaaa1', blockers: [{ id }] })

    await deliver(pull)
    await allDone()
    await endReviews()
    expect(await contract()).toMatchObject({
      head: 'bbbbbbb2',
      round: 1,
      verdict: 'mergeable',
      withdrawn_since_last_round: [id],
    })
    expect(lastCheck()).toContain('1 withdrawn since last round')
    expect(await brief()).toContain(`${SECTION}\n- round 1: ${SKIPS.title}`)
  })

  test('is not once somebody opened its conversation again, nor when a person closes it then', async () => {
    fakeMentionModel(() => withdrawn())
    await disagree()
    resolveAs(null, thread())
    await applyDecision(REF)
    expect(await contract()).toMatchObject({
      blockers: [{ title: SKIPS.title }],
      withdrawn_since_last_round: [],
    })
    resolveAs('ana', thread())
    await applyDecision(REF)
    expect(await contract()).toMatchObject({ blockers: [], withdrawn_since_last_round: [] })
  })

  test('nor when that person was quicker than the count', async () => {
    fakeMentionModel(() => withdrawn())
    await disagree()
    resolveAs('ana', thread())
    await applyDecision(REF)
    expect(await contract()).toMatchObject({ blockers: [], withdrawn_since_last_round: [] })
    expect((await mergeBriefOf(REF))?.waived).toMatchObject([{ title: SKIPS.title }])
  })

  test('leaves a loop that had stood still with a person, counted once or twice', async () => {
    pull.raises = () => [SKIPS, ROUNDS]
    await reviewPush(pull, true)
    await push(KEEPS_IT)
    await push(KEEPS_IT, 'bbbbbbb3')
    fakeMentionModel(() => withdrawn())
    await disagree()
    const contract = { round: 3, verdict: 'needs_human', blockers: [{ title: ROUNDS.title }] }
    expect(await applyDecision(REF)).toMatchObject({ state: 'unchanged', contract })
  })
})
