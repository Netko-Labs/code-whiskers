import { expect, test } from 'bun:test'
import { applyDecision } from '../../src/review'
import { CHECK_NAME } from '../../src/review/constants'
import { rewrite } from '../support/rewrite'
import {
  conclusions,
  during,
  type FakeCheck,
  github,
  openPull,
  readPull,
  sha,
  shownOn,
  useFakeWorld,
  VERDICT_GOES_OUT,
} from './support'

useFakeWorld()

/** #2 is blocked, and #1 is not. The third check, which says #2 again, is the latest in any order. */
async function readBoth(): Promise<FakeCheck[]> {
  await readPull(openPull({ number: 2, base: 'release' }), 'Rounds twice')
  await readPull(openPull({ number: 1 }))
  expect(github.checks).toHaveLength(3)
  expect(shownOn(sha('a'))).toEqual(['#2 failure'])
  return github.checks
}

/** Has the second check, the green one, end a second after the third. */
const endGreenLast = ([, clear, said]: FakeCheck[]) =>
  rewrite(clear, { endedAt: Number(said?.endedAt) + 1 })
/** Leaves the third one out, and has the first, the red one, end last. */
const makeGreenLast = (checks: FakeCheck[]) => {
  checks.pop()
  const [said, clear] = checks
  rewrite(said, { endedAt: Number(clear?.endedAt) + 1 })
}

test.each([
  ['ended last', endGreenLast],
  ['made last', makeGreenLast],
])(
  'a green check that an older release left, %s, is put right by the next decision',
  async (_, leave) => {
    leave(await readBoth())
    expect(shownOn(sha('a')).toSorted()).toEqual(['#1 success', '#2 failure'])
    await applyDecision({ owner: 'acme', repo: 'shop', prNumber: 1 })
    expect(shownOn(sha('a'))).toEqual(['#2 failure'])
  },
)

test('a check of an older release, which names no pull request, is finished with the others', async () => {
  during(VERDICT_GOES_OUT, async () => {
    const unnamed = { name: CHECK_NAME, headSha: sha('a'), detailsUrl: null, output: null }
    github.checks.push({ id: 90, status: 'queued', conclusion: null, ...unnamed })
  })
  await readPull(openPull())
  expect(conclusions()).toEqual(['success', 'success'])
})
