import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision, publishMergeBrief } from '../src/review'
import { BRIEF_MARKER } from '../src/review/brief'
import { allDone, endReviews } from './review-run/support'
import { CART, CART_DIFF, CART_LINES, nameOf, SKIPS } from './support/cart'
import { deliver } from './support/deliver'
import { httpError } from './support/github'
import { tooManyRules } from './support/memory'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { BOT } from './support/threads'

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.delta = CART_DIFF
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

const edits = () => pull.github.to('PATCH /repos/{owner}/{repo}/issues/comments/{comment_id}')
const briefs = () => pull.comments.filter(({ body }) => body.includes(BRIEF_MARKER))
/** Pushes a new head and has it reviewed: the brief says all of `texts` once that is done. */
async function push(head: string, raised: LlmFinding[], ...texts: string[]) {
  pull.head = head
  pull.raises = () => raised
  await deliver(pull)
  await allDone()
  for (const text of texts) expect(briefs()[0]?.body).toContain(text)
}

describe('the merge brief on the pull request', () => {
  test('waits while the loop runs, and is posted when that ends', async () => {
    await push('aaaaaaa1', [SKIPS])
    pull.delta = `diff --git a/${CART} b/${CART}\n--- a/${CART}\n+++ b/${CART}\n@@ -11,1 +11,1 @@\n-  ${CART_LINES[0]}\n+  const total = items.reduce(add, 0)\n`
    pull.diff = CART_DIFF.replace('.slice(1)', '')
    for (const thread of pull.threads) thread.isOutdated = true
    await push('bbbbbbb1', [], '## Merge brief — Mergeable', `round 2: ${SKIPS.title}`)
    expect(briefs()).toHaveLength(1)
    expect(edits()).toEqual([])
  })

  test('stops saying Mergeable once a later push is blocked', async () => {
    await push('aaaaaaa1', [], 'Mergeable')
    await push('bbbbbbb1', [SKIPS], 'Needs changes', '`bbbbbbb` · round 2', SKIPS.title)
    expect(briefs()).toHaveLength(1)
  })

  test('names the new head after a docs-only push', async () => {
    await push('aaaaaaa1', [], 'Mergeable')
    pull.settings = { isDocsOnlySkipped: true }
    pull.changedSince = ['README.md']
    await push('bbbbbbb1', [], '`bbbbbbb` · round 1')
    expect(pull.checks.at(-1)?.output.title).toStartWith('Docs only')
    expect(briefs()).toHaveLength(1)
  })

  test('follows a decision made without a push, either way', async () => {
    await push('aaaaaaa1', [SKIPS])
    pull.dismissed = [nameOf(SKIPS)]
    await applyDecision(REF)
    expect(briefs()[0]?.body).toContain('Mergeable')
    pull.dismissed = []
    await applyDecision(REF)
    expect(briefs()).toHaveLength(1)
    expect(briefs()[0]?.body).toContain('Needs changes')
  })

  test('that GitHub did not take is brought up to date by the next look', async () => {
    await push('aaaaaaa1', [], 'Mergeable')
    await push('bbbbbbb1', [SKIPS], 'Needs changes')
    const { comments } = pull
    const refusing = () => {
      throw httpError(502)
    }
    Object.defineProperty(pull, 'comments', { get: refusing, configurable: true })
    pull.dismissed = [nameOf(SKIPS)]
    await applyDecision(REF)
    Object.defineProperty(pull, 'comments', { value: comments })
    expect(briefs()[0]?.body).toContain('Needs changes')
    await applyDecision(REF)
    expect(briefs()[0]?.body).toContain('Mergeable')
  })

  test('names the team rules nobody checked, also after a docs-only push and a decision', async () => {
    pull.memory = tooManyRules()
    const missed = '### Team rules not checked'
    await push('aaaaaaa1', [], 'Mergeable', missed, 'Rule 19: ')
    pull.settings = { isDocsOnlySkipped: true }
    pull.changedSince = ['README.md']
    await push('bbbbbbb1', [], '`bbbbbbb` · round 1', missed)

    pull.settings = {}
    await push('ccccccc1', [SKIPS], 'Needs changes', missed)
    pull.dismissed = [nameOf(SKIPS)]
    await applyDecision(REF)
    expect(briefs()[0]?.body).toContain('Mergeable')
    expect(pull.checks.at(-1)?.output.summary).toContain('team rules did not fit')
  })

  test('is edited only when it says something new, and never in somebody else’s comment', async () => {
    const quote = { id: 900, body: `Is this right?\n${BRIEF_MARKER}`, user: { login: 'ben' } }
    pull.comments.push(quote)
    await push('aaaaaaa1', [])
    await publishMergeBrief(REF)
    await publishMergeBrief(REF)
    expect(pull.comments.map(({ user }) => user.login)).toEqual(['ben', BOT])
    expect(quote.body).toStartWith('Is this right?')
    expect(edits()).toEqual([])
  })
})
