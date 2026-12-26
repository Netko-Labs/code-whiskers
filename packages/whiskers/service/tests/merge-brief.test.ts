import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { type LlmFinding, pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision, mergeBriefOf, publishMergeBrief, ReviewProviderError } from '../src/review'
import { BRIEF_MARKER } from '../src/review/brief'
import { endReviews } from './review-run/support'
import { CART_DIFF, CART_LINES, cartChange, nameOf, SKIPS, SUMS_ALL } from './support/cart'
import { deliverAndWait } from './support/deliver'
import { newFile } from './support/diff'
import { eventually } from './support/eventually'
import { holdCall, httpError, refuseCalls } from './support/github'
import { tooManyRules } from './support/memory'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { skipsFixed } from './support/rulings'
import { BOT, resolveAs, threadOn } from './support/threads'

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

const NOT_CHECKED = '### Not checked for a fix'
/** The section on blockers that people settled, with the one these tests raise in it, and how. */
const letGo = (how: string) =>
  new RegExp(`${NOT_CHECKED} .*\\n- \\*\\*high\\*\\* .*${SKIPS.title}.* \\(${how}\\)`)

const edits = () => pull.github.to('PATCH /repos/{owner}/{repo}/issues/comments/{comment_id}')
const briefs = () => pull.comments.filter(({ body }) => body.includes(BRIEF_MARKER))
/** Pushes a new head and has it reviewed: the brief says all of `texts` once that is done. */
async function push(head: string, raised: LlmFinding[], ...texts: string[]) {
  pull.head = head
  pull.raises = () => raised
  await deliverAndWait(pull)
  for (const text of texts) expect(briefs()[0]?.body).toContain(text)
}
/** Has the reviewed commit read once more, as for a base branch that lacks one of its files. */
async function readAgain(raises: PullRequest['raises']) {
  pull.diff = `${CART_DIFF}${newFile('src/tax.ts', 3)}`
  pull.raises = raises
  await deliverAndWait(pull, 'edited', 'whole_diff')
}
const outOfCredits = () => {
  throw new ReviewProviderError('no credits left', { kind: 'permanent' })
}

describe('the merge brief on the pull request', () => {
  test('waits while the loop runs, and is posted when that ends', async () => {
    await push('aaaaaaa1', [SKIPS])
    pull.delta = cartChange(11, CART_LINES[0], SUMS_ALL)
    pull.diff = CART_DIFF.replace(CART_LINES[0], SUMS_ALL)
    pull.rules = skipsFixed
    await push('bbbbbbb1', [], '## Merge brief — Ready to merge', `round 2: ${SKIPS.title}`)
    expect(briefs()).toHaveLength(1)
    expect(edits()).toEqual([])
  })

  test('stops saying Ready to merge once a later push is blocked', async () => {
    await push('aaaaaaa1', [], 'Ready to merge')
    await push('bbbbbbb1', [SKIPS], 'Needs changes', '`bbbbbbb` · round 2', SKIPS.title)
    expect(briefs()).toHaveLength(1)
  })

  test('says once the pull request is a layer of a stack that merging it merges others', async () => {
    await push('aaaaaaa1', [], '## Merge brief')
    expect(briefs()[0]?.body).not.toContain('stack')
    await db.update(pullRequestTable).set({ stackNumber: 119, stackPosition: 3 })
    await publishMergeBrief(REF)
    expect(briefs()).toHaveLength(1)
    expect(briefs()[0]?.body).toContain('This is layer 3 of stack #119: merging it also merges')
  })

  test('stops saying it when that commit was to be read again and could not be', async () => {
    await push('aaaaaaa1', [], 'Ready to merge')
    await readAgain(outOfCredits)
    expect(briefs()).toHaveLength(1)
    expect(briefs()[0]?.body).toStartWith('## Merge brief — Out of date')
    expect(briefs()[0]?.body).toContain('this one (ready to merge) no longer counts')
    expect(await mergeBriefOf(REF)).toMatchObject({ isReplaced: true, verdict: 'mergeable' })

    await readAgain(() => [])
    expect(briefs()).toHaveLength(1)
    expect(briefs()[0]?.body).toStartWith('## Merge brief — Ready to merge')
  })

  test('is not begun with a verdict that no longer counts', async () => {
    await push('aaaaaaa1', [], 'Ready to merge')
    pull.comments.length = 0
    await readAgain(outOfCredits)
    expect(briefs()).toEqual([])
  })

  test('gives way to one that another worker began at the same moment', async () => {
    await push('aaaaaaa1', [], 'Ready to merge')
    const { comments } = pull
    const [theirs] = briefs()
    if (theirs) theirs.body = `## Merge brief\n\n${BRIEF_MARKER}`
    // When this worker looked, GitHub did not have it yet.
    const lists = [[]]
    const list = () => lists.shift() ?? comments
    Object.defineProperty(pull, 'comments', { get: list, configurable: true })
    await publishMergeBrief(REF)
    expect(briefs()).toEqual([
      expect.objectContaining({ id: theirs?.id, body: expect.stringContaining('Ready to merge') }),
    ])
  })

  test('written before a decision never lands on top of the one after it', async () => {
    await push('aaaaaaa1', [], 'Ready to merge')
    await push('bbbbbbb1', [SKIPS], SKIPS.title)
    const first = await holdCall((route) => /^PATCH .*\/issues\/comments\//.test(route))
    pull.dismissed = [nameOf(SKIPS)]
    const before = publishMergeBrief(REF)
    await eventually(() => expect(first.isOnItsWay()).toBe(true))
    pull.dismissed = []
    const after = publishMergeBrief(REF)
    await Promise.race([after, Bun.sleep(100)])
    first.release()
    await Promise.all([before, after])
    expect(briefs()[0]?.body).toContain(SKIPS.title)
  })

  test('says which later push failed and how to have it read, only while it is newest', async () => {
    await push('aaaaaaa1', [], 'Ready to merge')
    const before = briefs()[0]?.body
    pull.raises = outOfCredits
    pull.head = 'bbbbbbb1'
    await deliverAndWait(pull)
    const body = briefs()[0]?.body
    expect(body).toStartWith('## Merge brief — Out of date')
    expect(body).toContain('Review failed on `bbbbbbb`')
    expect(body).toContain('Re-run')
    expect(body).not.toContain('Ready to merge')
    expect(body).not.toContain('credits')
    expect(await mergeBriefOf(REF)).toMatchObject({ head: 'aaaaaaa1', isReplaced: true })
    await db.update(pullRequestTable).set({ headSha: 'ccccccc1' })
    expect((await mergeBriefOf(REF))?.markdown).toBe(before)
  })

  test('names the new head after a docs-only push', async () => {
    await push('aaaaaaa1', [], 'Ready to merge')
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
    expect(briefs()[0]?.body).toContain('Ready to merge')
    expect(briefs()[0]?.body).toMatch(letGo('dismissed in the console'))
    pull.dismissed = []
    await applyDecision(REF)
    expect(briefs()).toHaveLength(1)
    expect(briefs()[0]?.body).toContain('Needs changes')
    expect(briefs()[0]?.body).not.toContain(NOT_CHECKED)
  })

  test('names a blocker that a person let go before the push that ended the loop', async () => {
    await push('aaaaaaa1', [SKIPS])
    pull.dismissed = [nameOf(SKIPS)]
    await push('bbbbbbb1', [], '## Merge brief — Ready to merge', '0 blockers open')
    expect(briefs()[0]?.body).toMatch(letGo('dismissed in the console'))
  })

  test('names one that was answered in the round that raised it, and lost its row with that', async () => {
    await push('aaaaaaa1', [SKIPS])
    resolveAs('ana', threadOn(pull))
    await applyDecision(REF)
    expect(briefs()[0]?.body).toContain('Ready to merge')
    expect(briefs()[0]?.body).toMatch(letGo('resolved by `@ana`'))
    await push('bbbbbbb1', [], 'Ready to merge', 'round 2')
    expect(briefs()[0]?.body).toMatch(letGo('resolved by `@ana`'))
    resolveAs(null, threadOn(pull))
    await push('ccccccc1', [SKIPS], 'Needs changes', '1 blocker open')
    expect(briefs()[0]?.body).not.toContain(NOT_CHECKED)
  })

  test('names one whose comment is gone from GitHub, and while GitHub does not answer', async () => {
    await push('aaaaaaa1', [SKIPS])
    await db.update(reviewTable).set({ completedAt: new Date(Date.now() - 60 * 60_000) })
    pull.threads.pop()
    await applyDecision(REF)
    await refuseCalls(() => true, 502)
    const brief = await mergeBriefOf(REF)
    expect(brief).toMatchObject({ verdict: 'mergeable', waived: [{ title: SKIPS.title }] })
    expect(brief?.markdown).toMatch(letGo('comment deleted'))
  })

  test('that GitHub did not take is brought up to date by the next look', async () => {
    await push('aaaaaaa1', [], 'Ready to merge')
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
    expect(briefs()[0]?.body).toContain('Ready to merge')
  })

  test('names the team rules nobody checked, also after a docs-only push and a decision', async () => {
    pull.memory = tooManyRules()
    const missed = '### Team rules not checked'
    await push('aaaaaaa1', [], 'Ready to merge', missed, 'Rule 19: ')
    pull.settings = { isDocsOnlySkipped: true }
    pull.changedSince = ['README.md']
    await push('bbbbbbb1', [], '`bbbbbbb` · round 1', missed)

    pull.settings = {}
    await push('ccccccc1', [SKIPS], 'Needs changes', missed)
    pull.dismissed = [nameOf(SKIPS)]
    await applyDecision(REF)
    expect(briefs()[0]?.body).toContain('Ready to merge')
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
