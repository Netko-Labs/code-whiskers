import { beforeEach, describe, expect, test } from 'bun:test'
import {
  addition,
  allDone,
  allReviews,
  BASE,
  change,
  checkOf,
  during,
  type FakePull,
  filesShown,
  github,
  grown,
  last,
  merged,
  model,
  modelAsked,
  movedDown,
  openAndReview,
  pushed,
  readWith,
  rebased,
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
    const pairs = github.calls
      .slice(compared)
      .flatMap((call) => call.split('/compare/')[1] ?? [])
      .filter((pair) => !pair.startsWith(BASE))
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

  test('that merges a document moved and changed has it read, and is known by it from then on', async () => {
    const withGuide = (name: string, at: number) =>
      addition('one', 10) + addition('guide', at).replaceAll('src/guide.ts', name)
    const [before, now] = ['docs/guide.md', 'docs/start/guide.md']
    const pull = await readWith({ diff: withGuide(before, 10) })
    change(pull, { diff: withGuide(now, 14), push: movedDown(before, now) })
    github.hasMerge = true
    await docsPushed(pull, [before, now])
    expect(await last()).toMatchObject({ round: 1, diffScope: 'delta' })
    await rebased(pull, 'c')
    await allDone()
    expect(filesShown()).toEqual([['src/one.ts', before], [now]])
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

describe('docs pushed together with a merge of the base branch', () => {
  const guide = addition('guide', 10).replaceAll('src/guide.ts', 'docs/guide.md')
  let pull: FakePull

  beforeEach(async () => {
    pull = await readWith({ diff: addition('one', 10) })
    Object.assign(github, { changedFiles: ['docs/guide.md', 'src/else.ts'], hasMerge: true })
  })

  test('are not read, and neither is what the merge brought', async () => {
    await merged(pull, 'b', guide + grown('else'), addition('one', 10) + guide)
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect(await last()).toMatchObject({ round: 1, verdict: 'approve', model: null })
    expect(checkOf(sha('b'))).toMatchObject({ conclusion: 'success' })
  })

  test.each([
    ['alone', ['docs/guide.md'], 'docs'],
    ['with code', ['docs/guide.md', 'src/else.ts'], 'delta'],
  ])(
    'are not read where the base branch changed the same document %s',
    async (_, files, diffScope) => {
      const now = guide.replace('10aaaaa', '14aaaaa')
      change(pull, { push: guide + (files[1] ? grown('else') : ''), diff: pull.diff + now })
      await docsPushed(pull, files)
      expect(model.prompts).toHaveLength(1)
      expect(await last()).toMatchObject({ round: 1, verdict: 'approve', diffScope })
    },
  )

  test('are not read with a file either that the base branch changed as well', async () => {
    await merged(pull, 'b', guide + grown('one'), addition('one', 14) + guide)
    await allDone()
    expect(filesShown()).toEqual([['src/one.ts'], ['src/one.ts']])
    expect(await last()).toMatchObject({ round: 1, verdict: 'approve' })
  })
})

test('of docs pushed after the base branch was written anew, only the code that it lost is read', async () => {
  const guide = addition('guide', 10).replaceAll('src/guide.ts', 'docs/guide.md')
  const longer = guide.replace('10bbbbb', '11bbbbb')
  const pull = await readWith({ diff: guide + addition('two', 12) })
  change(pull, {
    push: longer.replace('10aaaaa', '10bbbbb'),
    diff: longer + addition('two', 12) + addition('one', 10),
  })
  await docsPushed(pull, ['docs/guide.md'])
  expect(filesShown().slice(1)).toEqual([['src/one.ts']])
})
