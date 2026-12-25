import { beforeEach, expect, spyOn, test } from 'bun:test'
import { mergeBriefOf } from '../src/review'
import * as state from '../src/review/review-state'
import { allDone, endReviews } from './review-run/support'
import { CART_LINES, SKIPS } from './support/cart'
import { deliver } from './support/deliver'
import { fakeMentionModel } from './support/model'
import { useOpenBlocker, withdrawn } from './support/open-blocker'
import { type PullRequest, REF } from './support/pull-request'

let pull: PullRequest
const { opened, disagree } = useOpenBlocker()
beforeEach(() => {
  pull = opened()
})

/** The next push is reviewed while GitHub is told of the withdrawal, which takes seconds. */
async function pushWhileTelling(patch: Partial<PullRequest>) {
  const { restateVerdict } = state
  let isFirst = true
  spyOn(state, 'restateVerdict').mockImplementation(async (...args) => {
    if (isFirst) {
      isFirst = false
      Object.assign(pull, { head: 'bbbbbbb2', ...patch })
      await deliver(pull)
      await allDone()
    }
    return await restateVerdict(...args)
  })
  fakeMentionModel(() => withdrawn())
  await disagree()
  await allDone()
  await endReviews()
}

async function withdrawalsInBrief() {
  const markdown = (await mergeBriefOf(REF))?.markdown ?? ''
  return markdown.split('\n').filter((line) => line.startsWith('- round'))
}

test('a withdrawal is named once, with its title, though a push of docs came in between', async () => {
  await pushWhileTelling({ changedSince: ['README.md'], settings: { isDocsOnlySkipped: true } })
  expect(await withdrawalsInBrief()).toEqual([`- round 1: ${SKIPS.title}`])
})

test('and though the push was of code', async () => {
  pull.raises = () => []
  await pushWhileTelling({
    diff: pull.diff.replace(CART_LINES[0], `${CART_LINES[0]} // the header`),
  })
  expect(await withdrawalsInBrief()).toEqual([`- round 1: ${SKIPS.title}`])
})
