import { describe, expect, test } from 'bun:test'
import { loopStatus, receivePullRequest } from '../../src/review'
import {
  allDone,
  allPulls,
  allQuiet,
  allReviews,
  change,
  checkOf,
  eventOf,
  finishedCheckOf,
  github,
  model,
  modelAsked,
  opened,
  openPull,
  pushed,
  REF,
  readinessOf,
  readPull,
  retargeted,
  rules,
  sha,
  statuses,
  studio,
  UNREAD,
  useFakeWorld,
} from './support'

useFakeWorld()

describe('a new base branch while reviews are paused', () => {
  test('has nothing read, and still ends what the old verdict allowed', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    const spent = model.prompts.length
    studio.pause('acme/shop')
    expect(await retargeted(pull)).toBeUndefined()
    await allDone()
    expect(model.prompts).toHaveLength(spent)
    expect(await statuses()).toEqual(['a:completed', 'a:superseded'])
    expect(await finishedCheckOf(sha('a'))).toMatchObject({ conclusion: 'cancelled' })
    expect(await readinessOf(pull)).toMatchObject({ isReady: false, isCurrentHead: false })
    expect(github.comments).toMatchObject([
      { body: expect.stringContaining('## Merge brief — Out of date') },
    ])

    studio.resumeAll()
    expect(await loopStatus(REF)).toMatchObject({ state: 'failed' })
    // The first review after the pause owes the whole diff: nobody read what the new branch added.
    await pushed(pull, sha('b'))
    await allDone()
    expect((await allReviews()).at(-1)).toMatchObject({ diffScope: 'full', deltaFrom: null })
    expect(await readinessOf(pull)).toMatchObject({ isReady: true })
  })

  test('stops the review of the old diff that began before the pause', async () => {
    const pull = openPull()
    model.hold()
    await opened(pull)
    await modelAsked(1)
    studio.pause('acme/shop')
    await retargeted(pull)
    model.release()
    await allDone()
    expect(await statuses()).toEqual(['a:superseded', 'a:superseded'])
    expect(github.reviews).toEqual([])
  })

  test('is only written down where nothing was ever reviewed', async () => {
    studio.pause('acme/shop')
    const pull = openPull()
    await opened(pull)
    await retargeted(pull)
    expect(await allPulls()).toMatchObject([{ baseRef: 'release' }])
    expect(await allReviews()).toEqual([])
    expect(github.checks).toEqual([])
  })

  test('opens a branch that requires the check, and the whole diff is still owed', async () => {
    const pull = openPull()
    await readPull(pull)
    rules.ruleset.add('release')
    studio.pause('acme/shop')
    await retargeted(pull)
    await allQuiet()
    expect(checkOf(sha('a'))).toMatchObject(UNREAD)
    expect(await readinessOf(pull)).toMatchObject({ isReady: false })
    expect(github.comments).toMatchObject([
      { body: expect.stringContaining('## Merge brief — Out of date') },
    ])
    studio.resumeAll()
    await pushed(pull, sha('b'))
    await allDone()
    expect((await allReviews()).at(-1)).toMatchObject({ status: 'completed', diffScope: 'full' })
  })

  test('and back again lets no commit through that its verdict holds there', async () => {
    const pull = openPull()
    rules.ruleset.add('main').add('release')
    await readPull(pull, 'Rounds twice')
    studio.pause('acme/shop')
    await retargeted(pull)
    await allQuiet()
    expect(checkOf(sha('a'))?.conclusion).toBe('neutral')
    await receivePullRequest(eventOf(change(pull, { base: 'main' }), 'edited'), 'whole_diff')
    await allQuiet()
    expect(checkOf(sha('a'))).toMatchObject({
      conclusion: 'cancelled',
      output: { summary: expect.stringContaining('did not clear it for a merge') },
    })
  })
})
