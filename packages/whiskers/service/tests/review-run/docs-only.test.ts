import { describe, expect, test } from 'bun:test'
import {
  allDone,
  allReviews,
  during,
  type FakePull,
  github,
  model,
  modelAsked,
  openAndReview,
  pushed,
  sha,
  statuses,
  useFakeWorld,
} from './support'

useFakeWorld()

/** Nothing but docs changed since the commit that was read. */
async function docsPushed(pull: FakePull, files = ['README.md']): Promise<void> {
  github.changedFiles = files
  await pushed(pull, sha('b'))
  await allDone()
}

describe('a docs-only push', () => {
  test('is read when GitHub took our approval back, or the pull request stays gated', async () => {
    const pull = await openAndReview()
    for (const review of github.reviews) review.state = 'DISMISSED'
    await docsPushed(pull)
    expect(model.prompts).toHaveLength(2)
    expect(github.reviews.map(({ state }) => state)).toEqual(['DISMISSED', 'APPROVED'])
  })

  test('is compared with the last push that was read, not with one nobody finished', async () => {
    const pull = await openAndReview()
    model.hold()
    await pushed(pull, sha('c'))
    await modelAsked(2)
    const compared = github.calls.length
    github.changedFiles = ['src/a.ts', 'README.md']
    await pushed(pull, sha('b'))
    model.release()
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'c:superseded', 'b:completed'])
    const pairs = github.calls.slice(compared).flatMap((call) => call.split('/compare/')[1] ?? [])
    expect(new Set(pairs)).toEqual(new Set([`${sha('a')}...${sha('b')}`]))
    expect((await allReviews()).at(-1)).toMatchObject({ round: 2, diffScope: 'delta' })
  })

  test('is read whole when the branch was rewritten: what was wrong once may be back', async () => {
    const pull = await openAndReview()
    github.isRewritten = true
    await docsPushed(pull)
    expect(model.prompts).toHaveLength(2)
    expect((await allReviews()).at(-1)).toMatchObject({ status: 'completed', diffScope: 'full' })
  })

  test('is read whole when it is so large that GitHub may not name every file', async () => {
    const pull = await openAndReview()
    await docsPushed(
      pull,
      Array.from({ length: 300 }, (_, at) => `docs/${at}.md`),
    )
    expect(model.prompts).toHaveLength(2)
    expect((await allReviews()).at(-1)).toMatchObject({ status: 'completed', diffScope: 'full' })
  })

  test('is not done before its check is: the next worker would leave it open', async () => {
    const pull = await openAndReview()
    const beginsOrEnds = /PATCH .*\/check-runs\/\d$/
    const whileItEnds: string[] = []
    during(beginsOrEnds, async () =>
      during(beginsOrEnds, async () => whileItEnds.push(...(await statuses()))),
    )
    await docsPushed(pull)
    expect(whileItEnds).toEqual(['a:completed', 'b:running'])
    expect((await allReviews()).at(-1)).toMatchObject({ status: 'completed', diffScope: 'docs' })
  })
})
