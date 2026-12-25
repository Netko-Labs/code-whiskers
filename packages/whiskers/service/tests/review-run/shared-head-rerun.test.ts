import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { CheckRerunEventSchema } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { rerunCheck } from '../../src/review'
import { CHECK_NAME } from '../../src/review/constants'
import {
  allDone,
  allReviews,
  checkOf,
  EVERY_ATTEMPT,
  type FakePull,
  github,
  model,
  opened,
  openPull,
  pushed,
  readPull,
  refuse,
  sha,
  studio,
  useFakeWorld,
} from './support'

useFakeWorld()

/** One branch, offered to `main` as #1 and to `release` as #2. */
let one: FakePull
let two: FakePull

beforeEach(() => {
  one = openPull({ number: 1 })
  two = openPull({ number: 2, base: 'release' })
})

const pressed = (what: object) =>
  rerunCheck(
    CheckRerunEventSchema.parse({
      action: 'rerequested',
      repository: { id: 900, full_name: 'acme/shop' },
      ...what,
    }),
  )
const pressedAll = () => pressed({ check_suite: { head_sha: sha('a') } })
const pressedOne = (prNumber: number) =>
  pressed({ check_run: { name: CHECK_NAME, head_sha: sha('a'), external_id: String(prNumber) } })

const asked = (call: RegExp) => github.calls.filter((made) => call.test(made)).length
/** Every review as `#<pull request> <status>`, those of one pull request together. */
const reviews = async () =>
  (await allReviews()).map(({ prNumber, status }) => `#${prNumber} ${status}`).toSorted()

describe('Re-run on all checks of a commit two pull requests share', () => {
  test('reviews both once more, each in whole, and the check waits for both', async () => {
    await readPull(one)
    await readPull(two)
    model.hold()
    expect(await pressedAll()).toMatchObject([
      { prNumber: 1, state: 'started' },
      { prNumber: 2, state: 'started' },
    ])
    expect(checkOf(sha('a'))?.conclusion).toBeNull()
    model.release()
    await allDone()
    expect(await reviews()).toEqual([
      '#1 completed',
      '#1 completed',
      '#2 completed',
      '#2 completed',
    ])
    expect((await allReviews()).slice(2).map(({ diffScope }) => diffScope)).toEqual([
      'full',
      'full',
    ])
    expect(checkOf(sha('a'))?.conclusion).toBe('success')
  })

  test('starts the one GitHub is silent about too, and neither of them twice', async () => {
    await readPull(one)
    await readPull(two)
    refuse(/GET .*\/pulls\/1$/, 503, 1)
    expect(await pressedAll()).toMatchObject([
      { prNumber: 1, state: 'started' },
      { prNumber: 2, state: 'started' },
    ])
    await allDone()
    expect(await reviews()).toEqual([
      '#1 completed',
      '#1 completed',
      '#2 completed',
      '#2 completed',
    ])
  })

  test('starts the other one when GitHub shows us one of them no more', async () => {
    await readPull(one)
    await readPull(two)
    refuse(/GET .*\/pulls\/1$/, 403, 1)
    expect(await pressedAll()).toMatchObject([{ prNumber: 2, state: 'started' }])
    await allDone()
    expect(await reviews()).toEqual(['#1 completed', '#2 completed', '#2 completed'])
  })

  test('is delivered again, with nobody started, while GitHub is silent about both', async () => {
    await readPull(one)
    await readPull(two)
    refuse(/GET .*\/pulls\/\d$/, 503, 2)
    await expect(pressedAll()).rejects.toThrow()
    await allDone()
    expect(await reviews()).toEqual(['#1 completed', '#2 completed'])
  })

  describe('while the database takes no more reviews', () => {
    const refusing = (which: string) =>
      db.execute(sql.raw(`alter table review add constraint refused check (${which}) not valid`))
    beforeEach(async () => {
      await readPull(one)
      await readPull(two)
    })
    afterEach(async () => {
      await db.execute(sql`alter table review drop constraint refused`)
    })

    test('of one of them, is not delivered again: the other would be read twice', async () => {
      await refusing('pr_number <> 2')
      expect(await pressedAll()).toMatchObject([{ prNumber: 1, state: 'started' }])
      await allDone()
      expect(await reviews()).toEqual(['#1 completed', '#1 completed', '#2 completed'])
    })

    test('of either, is delivered again', async () => {
      await refusing('false')
      await expect(pressedAll()).rejects.toThrow()
    })
  })

  test('leaves the one alone that got another push', async () => {
    await readPull(one)
    await readPull(two)
    await pushed(two, sha('b'))
    await allDone()
    expect(await pressedAll()).toMatchObject([{ prNumber: 1, state: 'started' }])
    await allDone()
    expect(await reviews()).toEqual([
      '#1 completed',
      '#1 completed',
      '#2 completed',
      '#2 completed',
    ])
  })

  test('reads the one too that was opened while the repository was paused', async () => {
    await readPull(one)
    studio.pause('acme/shop')
    await opened(two)
    studio.resumeAll()
    expect(await reviews()).toEqual(['#1 completed'])
    expect(await pressedAll()).toHaveLength(2)
    await allDone()
    expect(await reviews()).toEqual(['#1 completed', '#1 completed', '#2 completed'])
  })

  test('says so while the repository is paused, and leaves the verdict that stands', async () => {
    await readPull(one)
    model.failures = EVERY_ATTEMPT
    await readPull(two)
    studio.pause('acme/shop')
    expect(await pressedAll()).toMatchObject([
      { prNumber: 1, state: 'paused' },
      { prNumber: 2, state: 'paused' },
    ])
    await allDone()
    expect(await reviews()).toEqual(['#1 completed', '#2 failed'])
    const endOf = (about: string) => github.checks.filter((run) => run.about === about).at(-1)
    expect(endOf('1')).toMatchObject({ conclusion: 'success' })
    expect(endOf('2')).toMatchObject({
      conclusion: 'cancelled',
      output: { summary: expect.stringContaining('Reviews are paused for this repository.') },
    })
  })
})

test('Re-run on all checks asks GitHub no more than on one where one pull request is there', async () => {
  await readPull(one)
  const calls = async (press: () => Promise<unknown>) => {
    const before = asked(/GET .*\/pulls\/\d$/)
    await press()
    await allDone()
    return asked(/GET .*\/pulls\/\d$/) - before
  }
  expect(await calls(pressedAll)).toBe(await calls(() => pressedOne(1)))
  expect(await reviews()).toEqual(['#1 completed', '#1 completed', '#1 completed'])
})
