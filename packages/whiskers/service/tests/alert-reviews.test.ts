import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { evaluateRule, previewCondition } from '../src/alerts'
import { addFinding, addPullRequest, addReview, ago, HOUR, MIN, NOW, rule } from './support/alerts'

const NEEDS_HUMAN = { triggers: ['needs_human' as const] }
const MERGEABLE = { triggers: ['mergeable' as const] }
const BLOCKED = { triggers: ['blocking_review' as const] }
const BLOCKS = { verdict: 'request_changes', loopVerdict: 'needs_changes', round: 1 } as const
const refsOf = async (patch: Parameters<typeof rule>[0]) =>
  (await evaluateRule(rule(patch), NOW)).firings.map((firing) => firing.subject.ref)

beforeEach(() => emptyTestDatabase(db))

describe('the loop hands a pull request to a human', () => {
  test('once: the pushes after it repeat the verdict, not the alert', async () => {
    await addReview({ loopVerdict: 'needs_changes', completedAt: ago(2 * HOUR) })
    const handedOver = await addReview({
      loopVerdict: 'needs_human',
      round: 5,
      completedAt: ago(MIN),
    })
    await addFinding(handedOver, 'high')
    await addFinding(handedOver, 'low')
    const { firings } = await evaluateRule(rule(NEEDS_HUMAN), NOW)
    expect(firings).toEqual([
      {
        title: 'Needs a person: acme/shop#7',
        text: 'Retry webhooks\nRound 5 · 1 blocking finding open',
        path: 'https://github.com/acme/shop/pull/7',
        trigger: 'needs_human',
        subject: { kind: 'review', ref: handedOver },
        projectId: null,
      },
    ])

    await addReview({ loopVerdict: 'needs_human', round: 6, completedAt: ago(MIN / 2) })
    expect(await refsOf(NEEDS_HUMAN)).toEqual([handedOver])
  })

  test('says so when nothing blocks it but a file is too long to read', async () => {
    await addReview({ loopVerdict: 'needs_human', round: 1, unreadFiles: ['src/big.ts'] })
    const { firings } = await evaluateRule(rule(NEEDS_HUMAN), NOW)
    expect(firings.map(({ text }) => text)).toEqual([
      'Retry webhooks\nRound 1 · 1 file not read in full',
    ])
  })

  test('is quiet about a push that only repeats an old hand-over', async () => {
    await addReview({ loopVerdict: 'needs_human', completedAt: ago(HOUR) })
    await addReview({ loopVerdict: null, status: 'failed', completedAt: ago(HOUR / 2) })
    await addReview({ loopVerdict: 'needs_human', completedAt: ago(MIN) })
    expect(await refsOf(NEEDS_HUMAN)).toEqual([])
  })

  test('hears nothing of a round that a push or a restart cut short', async () => {
    await addReview({ loopVerdict: 'needs_human', completedAt: ago(HOUR) })
    await addReview({ status: 'superseded', completedAt: ago(HOUR / 2) })
    await addReview({ status: 'superseded', summary: 'Interrupted: …', completedAt: ago(MIN) })
    const triggers = ['needs_human', 'mergeable', 'review_failed', 'blocking_review'] as const
    for (const trigger of triggers) expect(await refsOf({ triggers: [trigger] })).toEqual([])

    await addReview({ loopVerdict: 'needs_human', completedAt: ago(MIN / 2) })
    expect(await refsOf(NEEDS_HUMAN)).toEqual([])
  })

  test('is news again after the pull request had moved on', async () => {
    await addReview({ loopVerdict: 'needs_human', completedAt: ago(3 * HOUR) })
    await addReview({ loopVerdict: 'needs_changes', completedAt: ago(2 * HOUR) })
    const again = await addReview({ loopVerdict: 'needs_human', completedAt: ago(MIN) })
    expect(await refsOf(NEEDS_HUMAN)).toEqual([again])
  })

  test('says nothing when the next review already settled it, or the pull request is closed', async () => {
    await addReview({ loopVerdict: 'needs_human', completedAt: ago(MIN) })
    await addReview({ loopVerdict: 'mergeable', completedAt: ago(MIN / 2) })
    expect(await refsOf(NEEDS_HUMAN)).toEqual([])

    const other = await addReview({ prNumber: 8, loopVerdict: 'needs_human' })
    await addPullRequest('open', 8)
    expect(await refsOf(NEEDS_HUMAN)).toEqual([other])
    await emptyTestDatabase(db)
    await addReview({ prNumber: 8, loopVerdict: 'needs_human' })
    await addPullRequest('merged', 8)
    expect(await refsOf(NEEDS_HUMAN)).toEqual([])
  })
})

describe('a pull request becomes mergeable', () => {
  test('once, whatever other pull requests are up to', async () => {
    await addReview({ prNumber: 9, loopVerdict: 'mergeable', completedAt: ago(HOUR) })
    await addReview({ loopVerdict: 'blocked', completedAt: ago(HOUR) })
    const ready = await addReview({ loopVerdict: 'mergeable', round: 3 })
    const { firings } = await evaluateRule(rule(MERGEABLE), NOW)
    expect(firings.map(({ title, text, subject }) => [title, text, subject.ref])).toEqual([
      ['Ready to merge: acme/shop#7', 'Retry webhooks\nRound 3 · nothing blocks', ready],
    ])
  })

  test('with a suggestion still open, which the alert does not deny', async () => {
    await addFinding(await addReview({ loopVerdict: 'mergeable', round: 3 }), 'medium')
    const { firings } = await evaluateRule(rule(MERGEABLE), NOW)
    expect(firings.map(({ text }) => text)).toEqual(['Retry webhooks\nRound 3 · nothing blocks'])
  })

  test('in a new repository, whatever was said of another one that had its name', async () => {
    await addReview({ repositoryId: 900, loopVerdict: 'mergeable', completedAt: ago(HOUR) })
    const ready = await addReview({ repositoryId: 901, loopVerdict: 'mergeable' })
    expect(await refsOf(MERGEABLE)).toEqual([ready])
  })

  test('belongs to the installation that owns the repository', async () => {
    await addReview({ owner: 'someone-else', loopVerdict: 'mergeable' })
    expect(await refsOf(MERGEABLE)).toEqual([])
  })
})

describe('a finished review', () => {
  test('is not lost when more finish at once than one pass sends', async () => {
    const failed = { triggers: ['review_failed' as const] }
    const ids: string[] = []
    for (let index = 0; index < 25; index += 1) {
      const completedAt = new Date(ago(MIN / 3).getTime() + index)
      ids.push(await addReview({ prNumber: index + 1, status: 'failed', completedAt }))
    }
    const first = await evaluateRule(rule(failed), NOW)
    const resumed = rule({ ...failed, lastEvaluatedAt: first.cursor.toISOString() })
    const second = await evaluateRule(resumed, new Date(NOW.getTime() + MIN))
    const told = [...first.firings, ...second.firings].map(({ subject }) => subject.ref)
    expect(new Set(told)).toEqual(new Set(ids))
  })

  test('of a push that is read again is told only when it ends another way', async () => {
    const failed = { triggers: ['review_failed' as const] }
    const push = { headSha: 'abc1234', verdict: null }
    const first = await addReview({ ...push, status: 'failed', completedAt: ago(MIN) })
    await addReview({ ...push, status: 'failed', completedAt: ago(MIN / 2) })
    expect(await refsOf(failed)).toEqual([first])

    const blocks = await addReview({ ...push, ...BLOCKS, completedAt: ago(MIN / 3) })
    await addReview({ ...push, ...BLOCKS, completedAt: ago(MIN / 4) })
    expect(await refsOf(BLOCKED)).toEqual([blocks])
    const worse = await addReview({ ...push, ...BLOCKS, completedAt: ago(MIN / 5) })
    await addFinding(worse, 'high', 'rate')
    expect(await refsOf(BLOCKED)).toEqual([blocks, worse])

    const next = await addReview({ headSha: 'def5678', status: 'failed', completedAt: ago(1) })
    expect(await refsOf(failed)).toEqual([first, next])
  })

  test('that failed says why', async () => {
    await addReview({ status: 'failed', summary: 'The model did not answer in time' })
    const { firings } = await evaluateRule(rule({ triggers: ['review_failed'] }), NOW)
    expect(firings[0]?.text).toBe('Retry webhooks\nThe model did not answer in time')
  })

  test.each([
    ['needs_changes', 'Needs changes'],
    ['blocked', 'Blocked'],
    ['needs_human', 'Needs a person'],
  ] as const)('that blocks goes by its verdict, as on GitHub: %s', async (loopVerdict, name) => {
    await addReview({ verdict: 'request_changes', loopVerdict })
    const { firings } = await evaluateRule(rule({ triggers: ['blocking_review'] }), NOW)
    expect(firings.map(({ title }) => title)).toEqual([`${name}: acme/shop#7`])
  })

  test('that blocks says how much is open', async () => {
    const id = await addReview({ verdict: 'request_changes' })
    await addFinding(id, 'critical')
    await addFinding(id, 'high')
    const { firings } = await evaluateRule(rule({ triggers: ['blocking_review'] }), NOW)
    expect(firings[0]?.text).toBe('Retry webhooks\n2 blocking findings open')
  })
})

describe('a review that needs changes', () => {
  /** One that ended so many seconds ago, with these findings by severity and fingerprint. */
  const blocks = async (
    seconds: number,
    round: number,
    ...found: `${'high' | 'low'} ${string}`[]
  ) => {
    const id = await addReview({ ...BLOCKS, round, completedAt: ago(seconds * 1_000) })
    for (const finding of found) {
      const [severity, fingerprint] = finding.split(' ') as ['high' | 'low', string]
      await addFinding(id, severity, fingerprint)
    }
    return id
  }

  test('is told once per round, and in one that goes on only of a blocker new in it', async () => {
    const first = await blocks(60, 1, 'high rate', 'low unit')
    await blocks(50, 1, 'high rate', 'low unit', 'low total')
    expect(await refsOf(BLOCKED)).toEqual([first])

    const worse = await blocks(40, 1, 'high rate', 'high unit')
    await addReview({ status: 'failed', completedAt: ago(35_000) })
    await blocks(30, 1, 'high unit')
    expect(await refsOf(BLOCKED)).toEqual([first, worse])

    const pushed = await blocks(20, 2, 'high unit')
    expect(await refsOf(BLOCKED)).toEqual([first, worse, pushed])
    expect(await previewCondition(rule(BLOCKED), NOW)).toMatchObject({ count: 3 })
  })

  test('is told again in the same round when nothing blocked in between', async () => {
    const first = await blocks(60, 1, 'high rate')
    await addReview({
      verdict: 'approve',
      loopVerdict: 'mergeable',
      round: 1,
      completedAt: ago(50_000),
    })
    const again = await blocks(40, 1, 'high rate')
    expect(await refsOf(BLOCKED)).toEqual([first, again])
  })
})
