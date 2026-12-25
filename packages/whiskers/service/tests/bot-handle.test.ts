import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { db } from '@code-whiskers/whiskers-repository'
import { ReviewProviderError } from '../src/review'
import { BRIEF_MARKER } from '../src/review/brief'
import * as studio from '../src/shared/studio/studio-client'
import { endReviews } from './review-run/support'
import { CART_DIFF, nameOf, SKIPS } from './support/cart'
import { deliverAndWait } from './support/deliver'
import { newFile } from './support/diff'
import { typeInConversation, typeOnThread } from './support/mention'
import { fakeMentionModel } from './support/model'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { scan } from './support/scan'
import { commentIdOf, lastWordOn, threadOn } from './support/threads'

const { github } = whiskersEnvConfig
const { botHandle } = github
const READ_AGAIN = 'push again or comment `@acme-cat review` to get it read'

let pull: PullRequest

/** An instance whose App is called something else. */
beforeEach(async () => {
  await emptyTestDatabase(db)
  github.botHandle = 'acme-cat'
  pull = openPullRequest()
})
afterEach(async () => {
  await endReviews()
  github.botHandle = botHandle
  mock.restore()
})

const lastComment = () => pull.comments.at(-1)?.body
const lastCheck = () => pull.checks.at(-1)?.output.summary

/** Two sections, and a model that has no answer for the second. */
function leaveHalfUnread() {
  pull.diff = newFile('src/a.ts', 300) + newFile('src/b.ts', 300)
  pull.delta = pull.diff
  pull.raises = (diff) => {
    if (diff.includes('src/b.ts')) throw new Error('no answer')
    return []
  }
}

describe('what a review says about asking for another', () => {
  test('in its own text, the check and, once a person has it, the merge brief', async () => {
    leaveHalfUnread()
    for (const round of [1, 2, 3, 4, 5]) {
      pull.head = `aaaaaaa${round}`
      await deliverAndWait(pull)
    }
    expect(pull.reviews.at(-1)?.body).toContain(READ_AGAIN)
    expect(lastCheck()).toContain(READ_AGAIN)
    const brief = pull.comments.find(({ body }) => body.includes(BRIEF_MARKER))
    expect(brief?.body).toContain(
      `Handed over because the reviewer could not read all of it: ${READ_AGAIN}.`,
    )
  })

  test('where it broke, in the comment and the check', async () => {
    pull.diff = CART_DIFF
    pull.raises = () => {
      throw new ReviewProviderError('no credits left', { kind: 'permanent' })
    }
    await deliverAndWait(pull)
    const hint = 'Comment `@acme-cat review`, or press Re-run on the check'
    expect(lastComment()).toContain(hint)
    expect(lastCheck()).toContain(hint)
  })
})

describe('what the bot answers with', () => {
  beforeEach(async () => {
    pull.diff = CART_DIFF
    pull.raises = () => [SKIPS]
    await reviewPush(pull)
  })

  test.each([
    ['remember', 'Say what to remember: `@acme-cat remember rule: money is integer cents`.'],
    ['ignore', 'Reply `@acme-cat ignore` on one of my review comments'],
  ])('%s, without what it takes, says how to give it', async (words, answer) => {
    await typeInConversation(REF, words)
    expect(lastComment()).toStartWith(`@ana ${answer}`)
  })

  test('fix, with nothing to fix, says how to name something', async () => {
    pull.dismissed = [nameOf(SKIPS)]
    await typeInConversation(REF, 'fix')
    expect(lastComment()).toBe(
      '@ana No finding is open on this pull request. Say what to change after `@acme-cat fix`, or reply with that on a review comment.',
    )
  })

  test.each([
    ['came too late', 409, 'To dismiss it now'],
    ['studio did not hear', null, 'In a few minutes'],
  ])('an ignore that %s says how to say it again', async (_why, status, when) => {
    spyOn(studio, 'writeToStudio').mockResolvedValue({ isDone: false, status, value: null })
    await typeOnThread(REF, threadOn(pull), 'ignore')
    expect(lastWordOn(pull)).toContain(`${when}, ask again with \`@acme-cat ignore\`.`)
  })

  test('an ignore that leaves a part unread says how to have it read', async () => {
    leaveHalfUnread()
    pull.head = 'bbbbbbb1'
    await reviewPush(pull)
    pull.dismissed = [nameOf(SKIPS)]
    await typeOnThread(REF, threadOn(pull), 'ignore')
    expect(lastWordOn(pull)).toContain(`part of the change was not read: ${READ_AGAIN}.`)
  })

  test('the model that answers a question is told what dismisses a finding', async () => {
    const asked = fakeMentionModel(() => 'The first item is a header.')
    await typeOnThread(REF, threadOn(pull), 'is that right?')
    expect(asked[0]).toContain('replying "@acme-cat ignore" on the thread')
  })

  test('a 🚀 asks for a fix in words this bot takes', async () => {
    const asked = fakeMentionModel(() => '{"explanation":"Sums all.","suggestion":null}')
    const on = commentIdOf(threadOn(pull).root.nodes[0]?.url ?? '')
    pull.reacted.push({ on, content: 'rocket', by: 'ana' })
    await scan()
    expect(asked).toHaveLength(1)
    expect(asked[0]).toContain('@acme-cat fix')
    expect(asked[0]).not.toContain('@code-whiskers')
  })
})
