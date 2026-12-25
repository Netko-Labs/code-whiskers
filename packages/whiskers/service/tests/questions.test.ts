import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { readMention, runMention } from '../src/mentions'
import { CART, CART_DIFF, SKIPS } from './support/cart'
import { typeInConversation, typeOnThread } from './support/mention'
import { fakeMentionModel } from './support/model'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { lastWordOn, threadOn } from './support/threads'

const FIX = JSON.stringify({ explanation: 'Drop the slice.', suggestion: null })

/** What a review skips comes first, then more code than one prompt takes. */
const section = (path: string, line: string, lines = 1) =>
  `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -1,0 +1,${lines} @@\n${`+${line}\n`.repeat(lines)}`
const LARGE = [
  section('bun.lock', '"left-pad": "1.0.0"', 3_000),
  ...Array.from({ length: 9 }, (_, at) => section(`src/part-${at}.ts`, 'const x = 1', 1_000)),
  section('src/roles.ts', 'grant(user, permission)'),
].join('')

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
  await reviewPush(pull)
})
afterEach(() => mock.restore())

const lastComment = () => pull.comments.at(-1)?.body ?? ''

describe('a question about a pull request', () => {
  test('too large to show whole reads what it is about, and says what it did not', async () => {
    pull.diff = LARGE
    const asked = fakeMentionModel(() => '`src/roles.ts` grants one.')
    await typeInConversation(REF, 'does anything here touch permissions?')

    expect(asked[0]).toContain('- bun.lock (+3000 −0)')
    expect(asked[0]).not.toContain('left-pad')
    expect(asked[0]).toContain('+grant(user, permission)')
    expect(lastComment()).toStartWith(
      '> does anything here touch permissions?\n\n`src/roles.ts` grants one.\n\n<details><summary>Read 5 of 11 changed files.',
    )
    expect(lastComment()).toMatch(/Not read: .*`src\/part-8\.ts`, `bun\.lock`\./)
  })

  test('is not shown what the repository does not have reviewed, unless it names the file', async () => {
    pull.diff = LARGE
    pull.settings = { unreviewedPaths: ['src/roles.ts'] }
    const asked = fakeMentionModel(() => 'It grants one.')
    await typeInConversation(REF, 'does anything here touch permissions?')
    expect(asked[0]).not.toContain('+grant(user, permission)')
    await typeInConversation(REF, 'what does roles.ts grant?')
    expect(asked[1]).toContain('+grant(user, permission)')
  })

  test('that was read whole ends with the answer', async () => {
    fakeMentionModel(() => 'Line 11 drops one.')
    await typeInConversation(REF, 'what does this do?')
    expect(lastComment()).toBe('> what does this do?\n\nLine 11 drops one.')
  })

  test('is all of the comment for the model, and what follows the mention for the reader', async () => {
    const asked = fakeMentionModel(() => 'No.')
    const body = '> Totals are cents.\n\nThe tax in cart.ts is not. @code-whiskers is that right?'
    const by = { login: 'ana', association: 'OWNER' }
    const request = await readMention(REF, { by, body, comment: null })
    if (!request) throw new Error('refused')
    await runMention(REF, request, { commentId: 501, isReviewComment: false })
    expect(asked[0]).toContain(`Question from ana:\n${body}`)
    expect(lastComment()).toBe('> is that right?\n\nNo.')
  })
})

describe('a fix told in prose', () => {
  test('for the whole pull request says which files it did not read', async () => {
    pull.diff = LARGE + CART_DIFF
    const asked = fakeMentionModel(() => FIX)
    await typeInConversation(REF, 'fix')
    expect(asked[0]).toContain('items.slice(1)')
    expect(lastComment()).toStartWith(
      '@ana Drop the slice.\n\n<details><summary>Read 6 of 12 changed files.',
    )
  })

  test('is written without what the repository does not have reviewed', async () => {
    pull.diff = LARGE + CART_DIFF
    pull.settings = { unreviewedPaths: ['src/part-*.ts'] }
    const asked = fakeMentionModel(() => FIX)
    await typeInConversation(REF, 'fix')
    expect(asked[0]).toContain('items.slice(1)')
    expect(asked[0]).not.toContain('+++ b/src/part-')
  })

  test('for one finding does not, once it read the file of the finding', async () => {
    pull.diff = LARGE + CART_DIFF
    delete pull.files[CART]
    const asked = fakeMentionModel(() => FIX)
    await typeOnThread(REF, threadOn(pull), 'fix')
    expect(asked[0]).toContain('items.slice(1)')
    expect(lastWordOn(pull)).toBe('Drop the slice.')
  })
})
