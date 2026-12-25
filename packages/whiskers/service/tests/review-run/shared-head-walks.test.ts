import { expect, test } from 'bun:test'
import { getStandingReview } from '../../src/queries'
import { applyDecision, receivePullRequest, requestReview } from '../../src/review'
import {
  allQuiet,
  change,
  eventOf,
  type FakeCheck,
  type FakePull,
  github,
  model,
  openPull,
  readPull,
  sha,
  shownAmong,
  studio,
  useFakeWorld,
} from './support'

const WALKS = 24
const STEPS = 10
/** Enough for a review and its two retries. */
const EVERY_ATTEMPT = 3
const BLOCKERS = ['Rounds twice', 'Skips the last item', 'Loses the currency']

useFakeWorld()

/** The same throws every time, for the same seed. */
function diceOf(seed: number) {
  let state = seed * 7_919
  return (sides: number): number => {
    state = (state * 48_271) % 2_147_483_647
    return state % sides
  }
}

const refOf = ({ owner, repo, number }: FakePull) => ({ owner, repo, prNumber: number })
const isOpen = ({ state }: FakePull) => state === 'open'
const placeOf = ({ head, state }: FakePull) => `${state} at ${head}`
const send = (pull: FakePull, patch: Partial<FakePull>, action: string) =>
  receivePullRequest(eventOf(change(pull, patch), action), action === 'closed' ? 'none' : 'push')

/** What can happen to a pull request, to one that is closed only the last. */
const EVENTS: Record<string, (pull: FakePull) => Promise<unknown>> = {
  'is reviewed again': (pull) => requestReview(refOf(pull)),
  'has a review that breaks': (pull) => {
    model.failures = EVERY_ATTEMPT
    return requestReview(refOf(pull))
  },
  'has its blocker dismissed, or brought back': (pull) => {
    studio.dismiss(BLOCKERS[pull.number - 1] ?? '')
    return applyDecision(refOf(pull))
  },
  'moves to the other commit': (pull) =>
    send(pull, { head: sha(pull.head === sha('a') ? 'b' : 'a') }, 'synchronize'),
  'is closed': (pull) => send(pull, { state: 'closed' }, 'closed'),
  'is reopened': (pull) => send(pull, { state: 'open' }, 'reopened'),
}
const NAMES = Object.keys(EVENTS)

const said = (run?: FakeCheck) => `#${run?.about} ${run?.conclusion}: ${run?.output?.title}`
const lastAbout = ({ number }: FakePull, runs: FakeCheck[]) =>
  runs.findLast(({ about }) => about === String(number))

/** Whichever run GitHub takes for the latest: it is about one that is here, and right for all. */
async function expectTruth(pulls: FakePull[], story: string): Promise<void> {
  for (const head of new Set(pulls.filter(isOpen).map((pull) => pull.head))) {
    const here = pulls.filter((pull) => isOpen(pull) && pull.head === head)
    const runs = github.checks.filter(({ headSha }) => headSha === head)
    const verdicts = await Promise.all(here.map((pull) => getStandingReview(refOf(pull), head)))
    const isClear = verdicts.every((review) => review?.loopVerdict === 'mergeable')
    const words = here.map((pull) => said(lastAbout(pull, runs)))
    for (const run of shownAmong(runs)) {
      expect(words, story).toContain(said(run))
      expect(run.conclusion === 'success', story).toBe(isClear)
    }
  }
  const open = github.checks.filter(({ conclusion }) => conclusion === null)
  expect(open, story).toEqual([])
}

/** Of those that stayed where they were, none was held while GitHub could show a green check. */
function expectNoFlash(stayed: FakePull[], story: string): void {
  for (const runs of github.checkHistory.splice(0)) {
    const words = stayed
      .filter(({ head }) => head === runs[0]?.headSha)
      .flatMap((pull) => lastAbout(pull, runs) ?? [])
    if (words.every(({ conclusion }) => conclusion === 'success')) continue
    expect(
      shownAmong(runs).map(({ conclusion }) => conclusion),
      story,
    ).not.toContain('success')
  }
}

test.each(Array.from({ length: WALKS }, (_, seed) => seed + 1))(
  'the check of a commit that several pull requests share is right after every step of walk %d',
  async (seed) => {
    const dice = diceOf(seed)
    const pulls = BLOCKERS.map((_, at) => openPull({ number: at + 1, base: `base-${at}` }))
    for (const [at, pull] of pulls.entries())
      await readPull(pull, ...BLOCKERS.slice(at, at + dice(2)))
    model.findings = []

    const stories: string[] = []
    for (let step = 0; step < STEPS; step++) {
      const before = pulls.map(placeOf)
      const happening = Array.from({ length: 1 + dice(2) }, () => {
        const pull = pulls[dice(pulls.length)] as FakePull
        const name = isOpen(pull) ? NAMES[dice(NAMES.length - 1)] : NAMES.at(-1)
        stories.push(`#${pull.number} ${name}`)
        return EVENTS[name ?? '']?.(pull)
      })
      await Promise.all(happening)
      await allQuiet()
      model.failures = 0
      const story = stories.join(', ')
      const stayed = pulls.filter((pull, at) => isOpen(pull) && placeOf(pull) === before[at])
      expectNoFlash(stayed, story)
      await expectTruth(pulls, story)
    }
  },
)
