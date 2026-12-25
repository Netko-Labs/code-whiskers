import { describe, expect, test } from 'bun:test'
import { getReview } from '../../src/queries'
import { receivePullRequest } from '../../src/review'
import {
  allDone,
  allReviews,
  blocker,
  change,
  during,
  eventOf,
  type FakePull,
  github,
  model,
  modelAsked,
  openPull,
  refuse,
  sha,
  statuses,
  useFakeWorld,
} from './support'

useFakeWorld()

const opened = async (): Promise<FakePull> => {
  const pull = openPull()
  await receivePullRequest(eventOf(pull, 'opened'), 'push')
  await allDone()
  return pull
}

/** Nothing but docs changed since the commit that was read. */
async function docsPushed(pull: FakePull, files = ['README.md']): Promise<void> {
  github.changedFiles = files
  await receivePullRequest(eventOf(change(pull, { head: sha('b') }), 'synchronize'), 'push')
  await allDone()
}

describe('a docs-only push', () => {
  test('is read when GitHub took our approval back, or the pull request stays gated', async () => {
    const pull = await opened()
    for (const review of github.reviews) review.state = 'DISMISSED'
    await docsPushed(pull)
    expect(model.prompts).toHaveLength(2)
    expect(github.reviews.map(({ state }) => state)).toEqual(['DISMISSED', 'APPROVED'])
  })

  test('is compared with the last push that was read, not with one nobody finished', async () => {
    const pull = await opened()
    model.hold()
    await receivePullRequest(eventOf(change(pull, { head: sha('c') }), 'synchronize'), 'push')
    await modelAsked(2)
    const compared = github.calls.length
    github.changedFiles = ['src/a.ts', 'README.md']
    await receivePullRequest(eventOf(change(pull, { head: sha('b') }), 'synchronize'), 'push')
    model.release()
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'c:superseded', 'b:completed'])
    const pairs = github.calls.slice(compared).flatMap((call) => call.split('/compare/')[1] ?? [])
    expect(new Set(pairs)).toEqual(new Set([`${sha('a')}...${sha('b')}`]))
    expect((await allReviews()).at(-1)).toMatchObject({ round: 2, diffScope: 'delta' })
  })

  test('is read whole when the branch was rewritten: what was wrong once may be back', async () => {
    const pull = await opened()
    github.isRewritten = true
    await docsPushed(pull)
    expect(model.prompts).toHaveLength(2)
    expect((await allReviews()).at(-1)).toMatchObject({ status: 'completed', diffScope: 'full' })
  })

  test('is read whole when it is so large that GitHub may not name every file', async () => {
    const pull = await opened()
    await docsPushed(
      pull,
      Array.from({ length: 300 }, (_, at) => `docs/${at}.md`),
    )
    expect(model.prompts).toHaveLength(2)
    expect((await allReviews()).at(-1)).toMatchObject({ status: 'completed', diffScope: 'full' })
  })

  test('is not done before its check is: the next worker would leave it open', async () => {
    const pull = await opened()
    const beginsOrEnds = /PATCH .*\/check-runs\/\d$/
    const whileItEnds: string[] = []
    during(beginsOrEnds, async () =>
      during(beginsOrEnds, async () => whileItEnds.push(...(await statuses()))),
    )
    await docsPushed(pull)
    expect(whileItEnds).toEqual(['a:completed', 'b:running'])
    expect((await allReviews()).at(-1)).toMatchObject({ status: 'completed', diffScope: 'docs' })
  })

  test('that passes at its second attempt keeps nothing of the first', async () => {
    model.findings = [blocker('Money as floats')]
    const pull = await opened()
    model.findings = [blocker('Rounds twice')]
    refuse(/GET .*\/compare\//, 502, 1)
    refuse(/POST .*\/pulls\/1\/reviews$/, 503, 1)
    await docsPushed(pull)
    expect(model.prompts).toHaveLength(2)
    const passed = (await allReviews()).at(-1)
    expect(passed).toMatchObject({ status: 'completed', diffScope: 'docs' })
    const stored = await getReview(passed?.id ?? '')
    expect(stored?.findings.map(({ title }) => title)).toEqual(['Money as floats'])
  })
})
