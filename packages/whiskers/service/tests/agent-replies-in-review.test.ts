import { beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { findingTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { CART_LINES } from './support/cart'
import { eventually } from './support/eventually'
import { fakeMentionModel, timedOut } from './support/model'
import { EYES, OBJECTION, ruling, useOpenBlocker } from './support/open-blocker'
import type { PullRequest } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { allOpen, skipsFixed } from './support/rulings'
import { commentIdOf } from './support/threads'

let pull: PullRequest
const { opened, thread, lastWord, reply, answerTo, disagree, push } = useOpenBlocker()

beforeEach(() => {
  pull = opened()
})

describe('an objection made while a review is on its way', () => {
  beforeEach(() => {
    spyOn(Bun, 'sleep').mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 1)))
  })

  test('gets that review’s ruling for an answer, and no second look', async () => {
    const asked = fakeMentionModel(() => ruling())
    let url = ''
    pull.raises = async () => {
      url = await reply('disagree')
      return []
    }
    await push(`${CART_LINES[0]} // the header`)
    const answer = await answerTo(url)
    expect(answer).toStartWith('**Stands.** Line 11 still slices the first item away.')
    expect(answer).toContain('Checked against the code of bbbbbbb after laptop disagreed.')
    expect(answer.match(/whiskers-ruling/g)).toHaveLength(1)
    expect(pull.questions[0]).toContain(OBJECTION)
    expect(asked).toEqual([])
    expect(pull.github.to(EYES)).toMatchObject([{ comment_id: commentIdOf(url) }])
  })

  test('has nothing left to answer when the review settles the blocker', async () => {
    const asked = fakeMentionModel(() => ruling())
    pull.rules = skipsFixed
    let url = ''
    pull.raises = async () => {
      url = await reply('disagree')
      return []
    }
    await push()
    expect(await answerTo(url)).toStartWith('Fixed in bbbbbbb. Every item is summed now.')
    expect(thread().isResolved).toBe(true)
    expect(asked).toEqual([])
  })

  test('that came too late for the review is checked once that is over, for the new round', async () => {
    const asked = fakeMentionModel(() => {
      expect(pull.questions).toHaveLength(1)
      return ruling()
    })
    pull.raises = () => []
    let url = ''
    const { rules } = pull
    pull.rules = async (question) => {
      url = await reply('disagree')
      return await rules(question)
    }
    await push(`${CART_LINES[0]} // the header`)
    const answer = await answerTo(url)
    expect(answer).toStartWith('**Stands.** Line 11 slices the first item away.')
    expect(answer).toContain('round=2')
    expect(asked).toHaveLength(1)
  })

  test('is checked at once when it is about a suggestion, which no review looks at again', async () => {
    const asked = fakeMentionModel(() => ruling())
    await db.update(findingTable).set({ severity: 'medium' })
    let url = ''
    pull.raises = async () => {
      url = await reply('disagree')
      await eventually(() => expect(asked).toHaveLength(1))
      return []
    }
    await push(`${CART_LINES[0]} // the header`)
    expect(await answerTo(url)).toStartWith('**Stands.**')
  })
})

test('a reply that says "fixed" costs nothing now, and the review of the push answers it', async () => {
  const asked = fakeMentionModel(() => ruling())
  const url = await reply('fixed', 'Fixed in bbbbbbb2.')
  expect(lastWord()).toStartWith('**laptop** (coding agent, via MCP) says this is fixed')
  expect(pull.github.to(EYES)).toEqual([])
  expect(asked).toEqual([])

  pull.raises = () => []
  await push(`${CART_LINES[0]} // the header`)
  expect(pull.questions[0]).toContain('The coding agent laptop says that it is fixed')
  expect(await answerTo(url)).toStartWith('**Still open.** Line 11 still slices')
  pull.head = 'ccccccc3'
  await reviewPush(pull)
  expect((await answerTo(url)).match(/Still open/g)).toHaveLength(1)
})

test('an agent whose fix the review overlooked can name its line, once a round', async () => {
  const asked = fakeMentionModel(() => ruling())
  await reply('fixed', 'Fixed in bbbbbbb2.')
  pull.raises = () => []
  await push(`${CART_LINES[0]} // the header`)
  expect(lastWord()).toStartWith('**Still open.**')

  expect(await disagree('src/cart.ts:12 puts it back.')).toStartWith('**Stands.** Line 11 slices')
  expect(asked[0]).toContain('src/cart.ts:12 puts it back.')
  expect(await disagree('Look again.')).toStartWith('Checked already in round 2')
  expect(asked).toHaveLength(1)
})

test('an agent hears once that a check came to nothing, and then what the next one finds', async () => {
  const url = await reply('fixed', 'Fixed in bbbbbbb2.')
  pull.raises = () => []
  pull.rules = () => {
    throw timedOut()
  }
  await push(`${CART_LINES[0]} // the header`)
  const told = await answerTo(url)
  expect(told).toStartWith(
    '**Not settled.** The check of bbbbbbb came to nothing: the model did not answer in time. The finding stays open, and the next review checks it again.',
  )
  expect(told).not.toContain('Checked against')
  pull.head = 'ccccccc3'
  await reviewPush(pull)
  expect(await answerTo(url)).toBe(told)

  pull.rules = allOpen
  pull.head = 'ddddddd4'
  await reviewPush(pull)
  expect(lastWord()).toStartWith('**Still open.** Line 11 still slices')
})
