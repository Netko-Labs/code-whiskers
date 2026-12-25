import { beforeEach, describe, expect, test } from 'bun:test'
import {
  ago,
  allQuiet,
  allReviews,
  checkOf,
  during,
  type FakePull,
  failureOf,
  github,
  joins,
  laterPasses,
  openAndReview,
  opened,
  openPull,
  refuse,
  reviewedThenJoined,
  rules,
  sha,
  stacked,
  states,
  statuses,
  studio,
  UNREAD,
  useFakeWorld,
} from './support'

useFakeWorld()

/** Four pull requests on top of each other, the lowest of them on `main`. */
function openStack(): [FakePull, FakePull, FakePull, FakePull] {
  const layerAt = (position: number) =>
    openPull({
      number: 100 + position,
      head: sha('abcd'[position - 1] ?? ''),
      base: position === 1 ? 'main' : `change-${99 + position}`,
      stack: { number: 119, position, base: 'main', joinedAt: ago(60) },
    })
  return [layerAt(1), layerAt(2), layerAt(3), layerAt(4)]
}

describe('a pause and a stack that goes where the check is required', () => {
  let layers: ReturnType<typeof openStack>
  beforeEach(() => {
    layers = openStack()
    studio.pause('acme/shop')
  })

  test('no layer is locked, though the branch it stands on has no rules', async () => {
    rules.ruleset.add('main')
    for (const layer of layers) await opened(layer)
    for (const { head } of layers) expect(checkOf(head)).toMatchObject(UNREAD)
  })

  test('nor one that joins it only after it was opened, as `gh stack submit` has it', async () => {
    rules.ruleset.add('main')
    const pull = openPull({ number: 105, head: sha('e'), base: 'change-104' })
    await opened(pull)
    expect(github.checks).toEqual([])
    await stacked(joins(pull, 0))
    expect(checkOf(sha('e'))).toMatchObject(UNREAD)
  })

  test('one that goes elsewhere gets nothing', async () => {
    rules.ruleset.add('change-101')
    await opened(layers[1])
    await allQuiet()
    expect([await allReviews(), github.checks]).toEqual([[], []])
  })

  test('while GitHub does not say where it goes, the event is a failed delivery', async () => {
    rules.ruleset.add('main')
    refuse(/GET .*\/pulls\/102$/, 503, 1)
    expect(await failureOf(opened(layers[1]))).toContain('refused')
    expect(await allReviews()).toEqual([])
    await opened(layers[1])
    expect(checkOf(sha('b'))).toMatchObject(UNREAD)
  })

  test("an agent's auto-merge from above would take it along, and is off before it passes", async () => {
    rules.ruleset.add('main')
    rules.autoMerge.set(101, 'code-whiskers[bot]').set(103, 'code-whiskers[bot]').set(104, 'ana')
    let left: number[] = []
    during(/POST .*\/check-runs$/, async () => {
      left = [...rules.autoMerge.keys()]
    })
    await opened(layers[1])
    expect(checkOf(sha('b'))).toMatchObject(UNREAD)
    expect(left).toEqual([101, 104])
  })
})

test('a verdict from before the pause stays when its pull request joins one', async () => {
  rules.ruleset.add('main')
  const pull = await openAndReview()
  studio.pause('acme/shop')
  await stacked(joins(pull, 1))
  await allQuiet()
  expect(checkOf(pull.head)).toMatchObject({ conclusion: 'success' })
  expect([await statuses(), states()]).toEqual([['a:completed'], ['APPROVED']])
})

test('an approval from before the stack is said again once reviews are resumed, not before', async () => {
  const pull = await reviewedThenJoined()
  studio.pause('acme/shop')
  await stacked(pull)
  await laterPasses()
  expect(states()).toEqual(['APPROVED'])
  studio.resumeAll()
  await laterPasses()
  expect(states()).toEqual(['APPROVED', 'APPROVED'])
})
