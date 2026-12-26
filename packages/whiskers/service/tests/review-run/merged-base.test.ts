import { beforeEach, describe, expect, test } from 'bun:test'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { MAX_CHUNK_CHARS } from '../../src/review/chunk/constants'
import { LOOP_HEADLINE } from '../../src/review/render'
import {
  addition,
  allDone,
  allReviews,
  checkOf,
  committed,
  EVERY_ATTEMPT,
  type FakePull,
  filesShown,
  found,
  github,
  grown,
  last,
  merged,
  model,
  modelAsked,
  movedDown,
  opened,
  openNow,
  openPull,
  readinessOf,
  readWith,
  rebased,
  said,
  sha,
  statuses,
  suggested,
  useFakeWorld,
} from './support'

const ONE = 'src/one.ts'
const TWO = 'src/two.ts'
const THREE = 'src/three.ts'
const ELSE = grown('else')

/** The same change to two files, at these lines of what the base branch has of them by now. */
const both = (one: number, two: number, above?: string) =>
  `${addition('one', one, above)}${addition('two', two, above)}`
const rounds = async () => (await allReviews()).map(({ round }) => round)

useFakeWorld()

describe('a change that was read, once the base branch is merged into it', () => {
  let pull: FakePull

  beforeEach(async () => {
    pull = await readWith({ diff: both(10, 10) }, suggested('one', 10), suggested('two', 10))
    model.findings = []
  })

  test('has the file read again that both changed and no other, and is approved in the same round', async () => {
    await merged(pull, 'b', grown('one') + ELSE, both(14, 10))
    await allDone()
    expect(filesShown()).toEqual([[ONE, TWO], [ONE]])
    expect(model.prompts.at(-1)).toContain('## What is read again')
    expect(model.prompts.at(-1)).not.toContain('took back')
    expect(model.prompts.at(-1)).not.toContain('Raise only what is new in this diff.')
    expect(model.prompts.at(-1)).not.toContain('problems these lines introduce')
    const review = await last()
    expect(review).toMatchObject({ round: 1, verdict: 'approve', loopVerdict: 'mergeable' })
    expect(review).toMatchObject({ diffScope: 'delta', deltaFrom: sha('a') })
    expect(review?.summary).toBe(
      'The same change as in aaaaaaa, with 1 file read again that the base branch changed as well: `src/one.ts`. For the rest that review still stands.',
    )
    expect(checkOf(sha('b'))).toMatchObject({
      conclusion: 'success',
      output: {
        title: `${LOOP_HEADLINE.mergeable} — round 1 · 1 low · the same change as in aaaaaaa, with 1 file read again`,
      },
    })
    expect(said(pull)).toEqual(['DISMISSED a', 'APPROVED b'])
    expect(await openNow()).toEqual([`low ${TWO}:10`])
    expect(await readinessOf(pull)).toMatchObject({
      isReady: false,
      ci: 'pending',
      restsOn: review?.summary,
    })
    expect(github.comments.at(-1)?.body).toContain(`\n\n${review?.summary}\n`)
  })

  test('is not read where the base branch changed none of its files', async () => {
    await merged(pull, 'b', ELSE)
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect(await last()).toMatchObject({ model: null, round: 1, verdict: 'approve' })
    expect((await last())?.summary).toBe(
      'The same change as in aaaaaaa, so it was not read again; that review still stands.',
    )
    expect((await openNow()).sort()).toEqual([`low ${ONE}:10`, `low ${TWO}:10`])
    expect(said(pull)).toEqual(['DISMISSED a', 'APPROVED b'])
  })

  test('has it read again with what the author pushed beside the merge, each file once', async () => {
    model.findings = [found('one', 14), suggested('three', 10)]
    await merged(
      pull,
      'b',
      grown('one') + addition('three', 10) + ELSE,
      both(14, 10) + addition('three', 10),
    )
    await allDone()
    expect(filesShown().slice(1)).toEqual([[THREE, ONE]])
    const [asked = ''] = model.prompts.slice(-1)
    expect(asked).toContain('report only\\nproblems these lines introduce, but for the files below')
    expect(asked).toContain('## What is read again')
    expect(asked).not.toContain('Raise only what is new in this diff.')
    const review = await last()
    expect(review).toMatchObject({ round: 2, verdict: 'request_changes', diffScope: 'delta' })
    expect(review?.summary).toBe(
      '1 file read again that the base branch changed as well: `src/one.ts`.\nRead it all.',
    )
    expect(checkOf(sha('b'))?.output?.title).toEndWith('1 high, 1 low · 1 file read again')
    expect((await openNow()).sort()).toEqual([`high ${ONE}:14`, `low ${THREE}:10`])
  })

  test('has it read once: neither the next push nor the next merge shows it a third time', async () => {
    await merged(pull, 'b', grown('one'), both(14, 10))
    await allDone()
    const three = addition('three', 10)
    await committed(pull, 'c', three, both(14, 10) + three)
    await allDone()
    expect(await last()).toMatchObject({ round: 2, summary: 'Read it all.' })
    await merged(pull, 'd', ELSE)
    await allDone()
    expect(filesShown()).toEqual([[ONE, TWO], [ONE], [THREE]])

    await merged(pull, 'e', grown('two'), both(14, 14) + three)
    await allDone()
    expect(filesShown().at(-1)).toEqual([TWO])
    expect(await rounds()).toEqual([1, 1, 2, 2, 2])
  })

  test('is read as a push where the merge brings lines of its own: a conflict, or another branch', async () => {
    const [was, now] = ['total = 0.1 + 0.2', 'total = 3 / 10']
    const solved = addition('one', 14).replace(was, now)
    const conflict = `${grown('one')}@@ -9,3 +13,3 @@ export function one() {
   export const rate = 2
-  export const ${was}
+  export const ${now}
 }
`
    await merged(pull, 'b', conflict, solved + addition('two', 10))
    await allDone()
    expect(filesShown().slice(1)).toEqual([[ONE, ONE]])
    expect(model.prompts.at(-1)).toContain(`-  export const ${was}`)
    expect(model.prompts.at(-1)).not.toContain('// four')
    expect(model.prompts.at(-1)).toContain('## What is read again')
    expect(model.prompts.at(-1)).toContain('in a part of its own: in\\nsrc/one.ts.')
    expect(await last()).toMatchObject({ round: 2, verdict: 'approve' })

    const three = addition('three', 10)
    await merged(pull, 'c', three, solved + addition('two', 10) + three)
    await allDone()
    expect(filesShown().slice(2)).toEqual([[THREE]])
    expect(model.prompts.at(-1)).toContain('problems these lines introduce.')
    expect(model.prompts.at(-1)).not.toContain('## What is read again')
    expect(await last()).toMatchObject({ round: 3, summary: 'Read it all.' })
  })

  test('has a file that the author only begins to change read as theirs, with what they take back', async () => {
    const three = addition('three', 14)
    const back = '@@ -30,2 +31,1 @@\n-export const guard = 1\n export const end = 1\n'
    const push = grown('three').replace('10b', '10a') + three.slice(three.indexOf('@@'))
    await merged(pull, 'b', push, pull.diff + three + back)
    await allDone()
    expect(filesShown().slice(1)).toEqual([[THREE]])
    const [asked = ''] = model.prompts.slice(-1)
    expect(asked).toContain('problems these lines introduce.')
    expect(asked).toContain('-export const guard')
    expect(asked).not.toContain('// four')
    expect(await last()).toMatchObject({ round: 2, summary: 'Read it all.' })
    await rebased(pull, 'c')
    await allDone()
    expect(filesShown()).toHaveLength(2)
  })

  test('has it read by whichever comes first, a merge or a rebase, and not by the other', async () => {
    await merged(pull, 'b', grown('one'), both(14, 10))
    await allDone()
    await rebased(pull, 'c')
    await allDone()
    expect(filesShown()).toEqual([[ONE, TWO], [ONE]])
    expect((await last())?.summary).toStartWith('The same change as in bbbbbbb, so it was not read')

    await rebased(pull, 'd', both(14, 14))
    await allDone()
    await merged(pull, 'e', ELSE)
    await allDone()
    expect(filesShown().slice(2)).toEqual([[TWO]])
    await merged(pull, 'f', grown('one'), both(18, 14))
    await allDone()
    expect(filesShown().slice(3)).toEqual([[ONE]])
    expect(await rounds()).toEqual([1, 1, 1, 1, 1, 1])
  })

  test('is not approved while no model answers, and what comes next reads the file', async () => {
    model.failures = EVERY_ATTEMPT
    await merged(pull, 'b', grown('one'), both(14, 10))
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'b:failed'])
    expect(checkOf(sha('b'))).toMatchObject({ conclusion: 'action_required' })
    expect(said(pull)).toEqual(['DISMISSED a'])
    await merged(pull, 'c', grown('one') + ELSE)
    await allDone()
    expect(filesShown().at(-1)).toEqual([ONE])
    expect(said(pull)).toEqual(['DISMISSED a', 'APPROVED c'])
  })

  test('has all of them read when the next merge comes while the file is read', async () => {
    model.hold()
    await merged(pull, 'b', grown('one'), both(14, 10))
    await modelAsked(2)
    await merged(pull, 'c', grown('one') + grown('two'), both(14, 14))
    model.release()
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'b:superseded', 'c:completed'])
    expect(filesShown().slice(1)).toEqual([[ONE], [ONE, TWO]])
    expect(await last()).toMatchObject({ round: 1, deltaFrom: sha('a') })
  })

  test('has it read also under another name, or where the merge had kept its own side', async () => {
    const [moved, three] = ['src/shop/one.ts', addition('three', 10)]
    await merged(pull, 'b', movedDown(ONE, moved), both(14, 10).replaceAll(ONE, moved))
    await allDone()
    expect(filesShown().slice(1)).toEqual([[moved]])
    expect((await last())?.summary).toBe(
      'Nothing reviewable of this pull request changed since aaaaaaa, with 1 file read again that the base branch changed as well: `src/shop/one.ts`. For the rest the last review still stands.',
    )
    expect(await openNow()).toEqual([`low ${TWO}:10`])
    // The base branch changed it, and no line of that is in what the merge brought.
    await merged(pull, 'c', ELSE, pull.diff + three)
    await allDone()
    expect(filesShown().slice(2)).toEqual([[THREE]])
    expect(await rounds()).toEqual([1, 1, 1])
  })

  test('goes on as before after a review that does not know its change', async () => {
    await db.update(reviewTable).set({ readChange: null })
    await merged(pull, 'b', grown('one'), both(14, 10))
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect(await last()).toMatchObject({ round: 1, verdict: 'approve', readChange: null })
    expect((await last())?.summary).toBe(
      'Nothing reviewable of this pull request changed since aaaaaaa; the last review still stands.',
    )
    await merged(pull, 'c', ELSE)
    await allDone()
    expect(model.prompts).toHaveLength(1)
  })
})

test('a change on top of another has only what is its own read, once the base branch took that in', async () => {
  const half = 'export const half = 1 / 2'
  const below = (diff: string) => diff.replace('export const total = 0.1 + 0.2', half)
  const alsoInOne = below(addition('one', 30)).replace(/^[^@]*/, '')
  const pull = await readWith(
    { diff: below(addition('zero', 10)) + addition('one', 10) + alsoInOne + addition('two', 10) },
    found('zero', 10, { evidence: half }),
    suggested('two', 10),
  )
  model.findings = []
  await merged(pull, 'b', ELSE, `${addition('one', 12)}${addition('two', 10)}`)
  await allDone()
  expect(filesShown().slice(1)).toEqual([[ONE]])
  expect(await last()).toMatchObject({ round: 1, verdict: 'approve' })
  expect(await openNow()).toEqual([`low ${TWO}:10`])
})

test('a merge while the first review runs is read whole, with what it brought left out', async () => {
  model.hold()
  const pull = openPull({ diff: both(10, 10) })
  await opened(pull)
  await modelAsked(1)
  await merged(pull, 'b', grown('one'), both(14, 10))
  model.release()
  await allDone()
  expect(await statuses()).toEqual(['a:superseded', 'b:completed'])
  expect(filesShown().at(-1)).toEqual([ONE, TWO])
  expect(await last()).toMatchObject({ diffScope: 'full', round: 1 })
})

test('a file that could not be read to its end after a merge holds the approval until it is', async () => {
  const Long = 'x'.repeat(MAX_CHUNK_CHARS * 0.6)
  const pull = await readWith({ diff: both(10, 10, Long) })
  model.failures = 1
  await merged(pull, 'b', grown('one') + grown('two'), both(14, 14, Long))
  await allDone()
  expect(await last()).toMatchObject({ verdict: 'comment', loopVerdict: 'needs_changes', round: 1 })
  expect((await last())?.unreadFiles).toHaveLength(1)
  expect(said(pull)).toEqual(['DISMISSED a', 'COMMENTED b'])
  await merged(pull, 'c', ELSE)
  await allDone()
  expect(filesShown().slice(-2).flat().sort()).toEqual([ONE, TWO])
  expect(await last()).toMatchObject({ diffScope: 'full', verdict: 'approve' })
})
