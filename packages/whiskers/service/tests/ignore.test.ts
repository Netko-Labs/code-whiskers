import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { countDismissals, dismissFinding } from '../src/mentions'
import { reactionMarker } from '../src/reactions/utils'
import { applyDecision } from '../src/review'
import * as studio from '../src/shared/studio/studio-client'
import { CART_DIFF, nameOf, SKIPS } from './support/cart'
import { verdict } from './support/contract'
import { tooLong } from './support/diff'
import { eventually } from './support/eventually'
import { holdCall, refuseCalls } from './support/github'
import { rootOf, typeOnThread } from './support/mention'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { COMMENTED_AT, lastWordOn, sayOn, threadOn } from './support/threads'

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
  await reviewPush(pull)
})
afterEach(() => mock.restore())

/** `ignore`, typed as a reply; studio records it, as it answers when it can. */
async function ignoreByWord() {
  pull.dismissed = [nameOf(SKIPS)]
  await typeOnThread(REF, threadOn(pull), 'ignore')
}

describe('ignoring the last blocker on GitHub', () => {
  test('clears the check and the block, and says so on the thread', async () => {
    await ignoreByWord()
    expect(await verdict()).toBe('mergeable')
    expect(pull.checks.at(-1)?.conclusion).toBe('success')
    expect(pull.reviews.map(({ state }) => state)).toEqual(['DISMISSED', 'APPROVED'])
    expect(threadOn(pull).isResolved).toBe(true)
    const said = lastWordOn(pull)
    expect(said).toStartWith(
      'Dismissed — not raised again on `acme/shop`. Nothing blocks this pull request.',
    )
    expect(said).toMatch(
      /To bring it back, retire its note in \[Memory\]\(http\S+\/console\/memory\)\./,
    )
  })

  test('says so where GitHub does not let the bot close the conversation', async () => {
    await refuseCalls((call) => call.includes('resolveReviewThread'), 403)
    await ignoreByWord()
    expect(await verdict()).toBe('mergeable')
    expect(threadOn(pull).isResolved).toBe(false)
    expect(lastWordOn(pull)).toStartWith(
      'Dismissed — not raised again on `acme/shop`. Nothing blocks this pull request. GitHub did not let CodeWhiskers resolve this conversation.',
    )
  })

  test('with a thumbs-down does the same and stays silent', async () => {
    const [root] = threadOn(pull).root.nodes
    root?.reactions.nodes.push({ createdAt: '2026-12-20T11:00:00Z', user: { login: 'ana' } })
    pull.dismissed = [nameOf(SKIPS)]
    const said = threadOn(pull).latest.nodes.length
    const request = { author: 'ana', thread: rootOf(threadOn(pull)), body: '' }
    const dismissal = await dismissFinding(REF, request, 'reacted 👎')
    await countDismissals(REF, dismissal ? [dismissal] : [], true)
    expect(await verdict()).toBe('mergeable')
    expect(threadOn(pull).latest.nodes).toHaveLength(said)
  })

  test('counts here though the console cannot record it and GitHub keeps the conversation open', async () => {
    const reach = studio.postToStudio as ReturnType<typeof mock>
    reach.mockImplementation(async () => false)
    await refuseCalls((call) => call.includes('resolveReviewThread'), 403)
    await typeOnThread(REF, threadOn(pull), 'ignore')
    expect(await verdict()).toBe('mergeable')
    expect(threadOn(pull).isResolved).toBe(false)
    expect(lastWordOn(pull)).toStartWith(
      'Dismissed on this pull request, but others may still raise it: the console did not answer. In a few minutes, ask again with `@code-whiskers ignore`.',
    )
    reach.mockImplementation(async () => true)
    await ignoreByWord()
    expect(lastWordOn(pull)).toStartWith('Dismissed — not raised again on')
  })

  test('says so when part of the change was never read, and the check still fails', async () => {
    pull.delta = tooLong()
    pull.diff = CART_DIFF + pull.delta
    pull.head = 'bbbbbbb1'
    await reviewPush(pull)
    await ignoreByWord()
    expect(await verdict()).toBe('needs_human')
    expect(pull.checks.at(-1)?.conclusion).toBe('failure')
    expect(lastWordOn(pull)).toStartWith(
      'Dismissed — not raised again on `acme/shop`. No blocker is open, but part of the change was not read: a person has to read what is missing, then list it as not reviewed under [Repositories](https://studio.localhost/console/repositories) in CodeWhiskers and press Re-run on the check.',
    )
  })

  test('and bringing it back in the console makes it a blocker again', async () => {
    await ignoreByWord()
    pull.dismissed = []
    await applyDecision(REF)
    expect(await verdict()).toBe('needs_changes')
    expect(threadOn(pull).isResolved).toBe(false)
    // The old `ignore` no longer answers it, but a new one would.
    expect((await applyDecision(REF)).state).toBe('unchanged')
    sayOn(threadOn(pull), {
      by: 'ana',
      association: 'OWNER',
      body: '@code-whiskers ignore: the first item is the header',
      at: '2026-12-21T10:00:00Z',
    })
    await applyDecision(REF)
    expect(await verdict()).toBe('mergeable')
  })
})

test('an `ignore` is answered once, also when something else is counted before its thread is closed', async () => {
  const closing = await holdCall((call) => call.includes('{ resolveReviewThread'))
  const ignored = ignoreByWord()
  await eventually(() => expect(closing.isOnItsWay()).toBe(true))
  await applyDecision(REF)
  closing.release()
  await ignored
  expect(threadOn(pull).isResolved).toBe(true)
  const said = threadOn(pull).latest.nodes.filter(({ author }) => author?.login !== 'ana')
  expect(said.slice(1).map(({ body }) => body)).toEqual([
    expect.stringMatching(/^Dismissed — not raised again on/),
  ])
})

test('an `ignore` older than the decision to bring the finding back does not dismiss it', async () => {
  spyOn(studio, 'writeToStudio').mockResolvedValue({ isDone: false, status: 409, value: null })
  await typeOnThread(REF, threadOn(pull), 'ignore')
  expect(threadOn(pull).isResolved).toBe(false)
  expect(await verdict()).toBe('needs_changes')
  expect(lastWordOn(pull)).toBe(
    'Not dismissed: somebody brought this finding back in CodeWhiskers after that was written. To dismiss it now, ask again with `@code-whiskers ignore`.',
  )
})

describe('what studio is told', () => {
  const told = (path: string) =>
    pull.toStudio.filter((sent) => sent.path === path).map(({ body }) => body)
  const lesson = (body: string) => ({
    body,
    sourceUrl: `https://github.com/acme/shop/pull/${REF.prNumber}#discussion_r${rootOf(threadOn(pull)).id}`,
    actor: 'ana',
  })

  test('the decision and what to remember of it go in one message', async () => {
    await typeOnThread(REF, threadOn(pull), 'ignore: the first item is the header')
    expect(told('findings/dismiss')).toEqual([
      {
        repo: 'acme/shop',
        file: SKIPS.file,
        title: SKIPS.title,
        note: 'ignored on GitHub by @ana: the first item is the header',
        learn: lesson(`${SKIPS.title} — the first item is the header`),
        saidAt: COMMENTED_AT,
      },
    ])
    expect(told('memory')).toEqual([])
  })

  test('a thumbs-down gives no reason, so none is remembered', async () => {
    const request = { author: 'ana', thread: rootOf(threadOn(pull)), body: '' }
    await dismissFinding(REF, request, 'reacted 👎', reactionMarker('-1'))
    expect(told('findings/dismiss')).toMatchObject([
      { note: 'ignored on GitHub by @ana: reacted 👎', learn: lesson(SKIPS.title) },
    ])
  })

  test('a long reason is cut after a word, which studio takes and the answer says', async () => {
    await typeOnThread(REF, threadOn(pull), `ignore ${'because of the header '.repeat(40)}`)
    const [sent] = told('findings/dismiss') as [{ note: string; learn: { body: string } }]
    expect(sent.note).toMatch(/(because|of|the|header)…$/)
    expect(sent.note.length).toBeLessThanOrEqual(500)
    expect(sent.learn.body).toMatch(/(because|of|the|header)…$/)
    expect(sent.learn.body.length).toBeLessThanOrEqual(600)
    expect(lastWordOn(pull)).toContain('The note keeps the start of the reason')
  })

  test('a studio that keeps no note with the decision gets it on its own', async () => {
    spyOn(studio, 'writeToStudio').mockResolvedValue({
      isDone: true,
      status: 200,
      value: { ok: true },
    })
    await typeOnThread(REF, threadOn(pull), 'ignore: on purpose')
    expect(told('memory')).toEqual([
      {
        repo: 'acme/shop',
        kind: 'dont_flag',
        paths: [SKIPS.file],
        source: 'review',
        ...lesson(`${SKIPS.title} — on purpose`),
      },
    ])
  })
})
