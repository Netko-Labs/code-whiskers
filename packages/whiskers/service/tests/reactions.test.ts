import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { getReview } from '../src/queries'
import { createThreadWatch } from '../src/reactions/threads'
import { applyDecision } from '../src/review'
import { CART, CART_DIFF, CART_LINES, nameOf, ROUNDS, SKIPS } from './support/cart'
import { keepDismissals } from './support/console'
import { blockers } from './support/contract'
import { eventually } from './support/eventually'
import { typeInConversation } from './support/mention'
import { fakeMentionModel, timedOut } from './support/model'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { scan } from './support/scan'
import { commentIdOf, repliesOn, resolveAs, threadOn } from './support/threads'

const HERE = [{ ref: REF, hasFindings: true }]

let pull: PullRequest
let reviewId: string

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS, ROUNDS]
  reviewId = (await reviewPush(pull)).review.id
})
afterEach(() => mock.restore())

const resolve = (line: number) => resolveAs('ana', threadOn(pull, line))

/** Somebody reacts to the finding on that line. */
function react(line: number, content: 'rocket' | 'confused', by = 'ana') {
  pull.reacted.push({ on: commentIdOf(threadOn(pull, line).root.nodes[0]?.url ?? ''), content, by })
}
const FIX = '{"explanation":"Sums all.","suggestion":"total()"}'

describe('a conversation resolved on GitHub', () => {
  test('counts within a scan while the App hears of no thread events', async () => {
    await scan()
    resolve(11)
    resolve(12)
    await scan()
    expect(await blockers()).toEqual([])
    expect(pull.checks.at(-1)?.conclusion).toBe('success')

    resolveAs(null, threadOn(pull, 12))
    await scan()
    expect(await blockers()).toEqual([ROUNDS.title])
    expect(pull.checks.at(-1)?.conclusion).toBe('failure')
  })

  test('while the worker was being replaced counts at its first look', async () => {
    resolve(11)
    resolve(12)
    const watch = createThreadWatch()
    watch.eventArrived()
    await watch.look(HERE)
    expect(await blockers()).toEqual([])
    expect(pull.checks.at(-1)?.conclusion).toBe('success')
  })

  test('as is one opened again on a pull request that was mergeable', async () => {
    resolve(11)
    resolve(12)
    await applyDecision(REF)
    resolveAs(null, threadOn(pull, 12))
    await createThreadWatch().look(HERE)
    expect(await blockers()).toEqual([ROUNDS.title])
    expect(pull.checks.at(-1)?.conclusion).toBe('failure')
  })

  test('as is a dismissal in the console the worker had only just heard of', async () => {
    pull.dismissed = [nameOf(SKIPS), nameOf(ROUNDS)]
    await createThreadWatch().look(HERE)
    expect((await getReview(reviewId))?.review.verdict).toBe('approve')
    expect(pull.checks.at(-1)?.conclusion).toBe('success')
  })

  test('and as is a finding brought back there on a mergeable pull request', async () => {
    pull.dismissed = [nameOf(SKIPS), nameOf(ROUNDS)]
    await applyDecision(REF)
    pull.dismissed = []
    await createThreadWatch().look(HERE)
    expect((await getReview(reviewId))?.review.verdict).toBe('request_changes')
    expect(pull.checks.at(-1)?.conclusion).toBe('failure')
  })

  test('is left to the events after one look, once GitHub sends them', async () => {
    const watch = createThreadWatch()
    watch.eventArrived()
    await watch.look(HERE)
    resolve(12)
    const looks = pull.github.to('ResolvedThreads').length
    await watch.look(HERE)
    expect(pull.github.to('ResolvedThreads')).toHaveLength(looks)
  })

  test('and counted before the worker was replaced is not told again', async () => {
    resolve(11)
    resolve(12)
    await applyDecision(REF)
    const told = structuredClone([pull.checks, pull.reviews, pull.comments])
    await createThreadWatch().look(HERE)
    expect([pull.checks, pull.reviews, pull.comments]).toEqual(told)
  })
})

describe('a reaction on a finding', () => {
  beforeEach(() => {
    pull.files[CART] = `${'\n'.repeat(10)}  ${CART_LINES[0]}\n  ${CART_LINES[1]}\n`
  })

  test('🚀 asks for a fix of that finding, once', async () => {
    const asked = fakeMentionModel(() => FIX)
    react(11, 'rocket')
    await scan()
    await scan()
    expect(asked).toHaveLength(1)
    expect(asked[0]).toContain(SKIPS.title)
    expect(repliesOn(pull, 11)).toEqual([
      expect.stringContaining('requested by @ana'),
      expect.stringContaining('```suggestion\ntotal()'),
    ])
  })

  test('🚀 waits while a fix somebody typed is being written', async () => {
    const { promise, resolve } = Promise.withResolvers<string>()
    const asked = fakeMentionModel(() => promise)
    const typed = typeInConversation(REF, 'fix')
    await eventually(() => expect(asked).toHaveLength(1))
    react(11, 'rocket')
    await scan()
    expect(repliesOn(pull, 11)).toEqual([])

    resolve(FIX)
    await typed
    await scan()
    expect(asked).toHaveLength(2)
    expect(repliesOn(pull, 11).at(-1)).toContain('```suggestion')
  })

  test('🚀 that fails says so at once and is not tried again', async () => {
    const asked = fakeMentionModel(() => 'not json')
    react(11, 'rocket')
    await scan()
    await scan()
    expect(asked).toHaveLength(1)
    expect(repliesOn(pull, 11)).toHaveLength(2)
    expect(repliesOn(pull, 11)[1]).toStartWith(
      "No fix was written: the model's answer could not be read.",
    )
  })

  test('😕 that fails is tried three times, and only then says so', async () => {
    const asked = fakeMentionModel(() => {
      throw timedOut()
    })
    react(11, 'confused')
    await scan()
    await scan()
    expect(repliesOn(pull, 11)).toEqual([])
    await scan()
    expect(repliesOn(pull, 11)).toHaveLength(1)
    expect(repliesOn(pull, 11)[0]).toStartWith(
      'The question was not answered: the model did not answer',
    )
    await scan()
    expect(asked).toHaveLength(3)
    expect(repliesOn(pull, 11)).toHaveLength(1)
  })

  test('waits while the approval of its installation is taken back', async () => {
    pull.isApproved = false
    const asked = fakeMentionModel(() => 'Because it starts at one.')
    react(11, 'confused')
    await scan()
    expect(asked).toEqual([])
    pull.isApproved = true
    await scan()
    expect(asked).toHaveLength(1)
    expect(repliesOn(pull, 11)).toEqual([expect.stringContaining('Because it starts at one.')])
  })

  test('from someone without a say does nothing', async () => {
    const asked = fakeMentionModel(() => 'never asked')
    react(11, 'confused', 'passer-by')
    await scan()
    expect(asked).toEqual([])
    expect(repliesOn(pull, 11)).toEqual([])
  })
})

describe('a thumbs-down on a finding', () => {
  const downvote = (by: string, createdAt: string) =>
    threadOn(pull, 11).root.nodes[0]?.reactions.nodes.push({ createdAt, user: { login: by } })
  const dismissals = () => pull.toStudio.filter(({ path }) => path === 'findings/dismiss')

  beforeEach(() => {
    keepDismissals(pull)
  })

  test('dismisses it without a word, until somebody brings it back in the console', async () => {
    downvote('ana', '2026-12-20T09:30:00Z')
    await scan()
    expect(pull.dismissed).toEqual([nameOf(SKIPS)])
    expect(await blockers()).toEqual([ROUNDS.title])
    expect(threadOn(pull, 11).isResolved).toBe(true)
    expect(repliesOn(pull, 11)).toEqual([])

    pull.dismissed = []
    await scan()
    expect(dismissals()).toHaveLength(1)
    await applyDecision(REF)
    expect(await blockers()).toEqual([SKIPS.title, ROUNDS.title])
    expect(threadOn(pull, 11).isResolved).toBe(false)
    expect(repliesOn(pull, 11)).toEqual([expect.stringContaining('somebody brought it back')])

    await scan()
    expect(dismissals()).toHaveLength(1)
    expect(await blockers()).toEqual([SKIPS.title, ROUNDS.title])
  })

  test('counts again when it is given after that, whoever gave the first', async () => {
    downvote('ana', '2026-12-20T09:30:00Z')
    await scan()
    pull.dismissed = []
    await applyDecision(REF)

    pull.insiders.push('ben')
    downvote('ben', '2026-12-20T12:00:00Z')
    await scan()
    expect(dismissals().at(-1)?.body).toMatchObject({
      note: 'ignored on GitHub by @ben: reacted 👎',
    })
    expect(await blockers()).toEqual([ROUNDS.title])
    pull.dismissed = []
    await applyDecision(REF)
    expect(await blockers()).toEqual([SKIPS.title, ROUNDS.title])
  })

  test('waits while the console cannot say what was dismissed already', async () => {
    pull.unanswered = ['suppressions']
    // The recompute is put off as well, and must not still be waiting when the next test starts.
    spyOn(Bun, 'sleep').mockResolvedValue(undefined)
    downvote('ana', '2026-12-20T09:30:00Z')
    await scan()
    expect(dismissals()).toEqual([])
    pull.unanswered = []
    await scan()
    expect(dismissals()).toHaveLength(1)
    await eventually(async () => expect(await blockers()).toEqual([ROUNDS.title]))
  })
})
