import { afterAll, beforeEach, describe, expect, setSystemTime, spyOn, test } from 'bun:test'
import { CheckRerunEventSchema, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { sql } from 'drizzle-orm'
import { receivePullRequest, requestReview, rerunCheck } from '../../src/review'
import { MAX_CHUNK_CHARS } from '../../src/review/chunk/constants'
import { CHECK_NAME } from '../../src/review/constants'
import { REBASE_PATIENCE_MS } from '../../src/review/run/constants'
import { wakeReviewsOf } from '../../src/review/run/flights'
import {
  addition,
  allDone,
  blocker,
  change,
  eventOf,
  type FakePull,
  github,
  joins,
  last,
  model,
  modelAsked,
  openPull,
  pushed,
  REF,
  readPull,
  rebased,
  refuse,
  retargeted,
  sha,
  statuses,
  until,
  useFakeWorld,
} from './support'

useFakeWorld()

const ask = () => requestReview(REF)

let pull: FakePull

/** Read on `a`. */
beforeEach(async () => {
  pull = openPull({ diff: addition('one', 10) })
  await readPull(pull)
})

async function isReadOn(letter: string): Promise<void> {
  await allDone()
  expect(model.prompts).toHaveLength(2)
  expect(await last()).toMatchObject({ headSha: sha(letter), status: 'completed' })
  expect((await last())?.model).not.toBeNull()
}

describe('a rebased change is read', () => {
  test('when a line beside it is another one now', async () => {
    const beside = addition('one', 10, 'export const rate = 3')
    await rebased(pull, 'b', beside.replace('10aaaaa..10bbbbb', '12aaaaa..12bbbbb'))
    await isReadOn('b')
  })

  test('when its lines went to another place of the file, as its blocker asked for', async () => {
    model.findings = [{ ...blocker('Rounds the wrong total'), file: 'src/one.ts', line: 10 }]
    await ask()
    await isReadOn('a')
    model.findings = []
    model.prompts.length = 0
    // The very same version of the file, and equal lines further down in it.
    await rebased(pull, 'b', addition('one', 14).replace('14aaaaa', '10aaaaa'))
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect(await last()).toMatchObject({ headSha: sha('b'), diffScope: 'full', round: 2 })
  })

  test.each([
    ['changes were known again', null],
    [
      'the place of a change was kept',
      sql`to_jsonb(((${reviewTable.readChange} #>> '{}')::jsonb - 'files')::text)`,
    ],
  ])('when its last review is from before %s', async (_, readChange) => {
    await db.update(reviewTable).set({ readChange })
    await rebased(pull, 'b')
    await isReadOn('b')
  })

  test.each([
    ['docs', 'README.md'],
    ['code', 'src/a.ts'],
  ])('when GitHub had not compared its commits before the last push, of %s', async (_, file) => {
    refuse(/GET .*\/compare\/0{40}/, 404, 1)
    await rebased(pull, 'b')
    await isReadOn('b')
    // Nobody can tell whether what was read is what this commit changes.
    expect((await last())?.readChange).toMatchObject({ fingerprint: '' })

    Object.assign(github, { isRewritten: false, hasMerge: true, changedFiles: [file] })
    await pushed(pull, sha('c'))
    await allDone()
    expect(model.prompts).toHaveLength(2)
    await rebased(pull, 'd')
    await allDone()
    expect(model.prompts).toHaveLength(3)
  })

  test('when its last review got no answer for a part of it', async () => {
    const above = 'x'.repeat(MAX_CHUNK_CHARS * 0.6)
    model.failures = 1
    await rebased(pull, 'b', addition('one', 10, above) + addition('two', 10, above))
    await allDone()
    expect(await last()).toMatchObject({ headSha: sha('b'), unreadFiles: [expect.any(String)] })
    const asked = model.prompts.length
    await rebased(pull, 'c')
    await allDone()
    expect(model.prompts).toHaveLength(asked + 2)
    expect(await last()).toMatchObject({ headSha: sha('c'), verdict: 'approve' })
  })
})

const pressed = () =>
  rerunCheck(
    CheckRerunEventSchema.parse({
      action: 'rerequested',
      check_run: { name: CHECK_NAME, head_sha: pull.head, external_id: '1' },
      repository: { id: 900, full_name: 'acme/shop' },
    }),
  )

describe('whoever asks has it read', () => {
  test.each([
    ['in a comment', ask],
    ['with Re-run', pressed],
  ])('%s, also when nothing changed', async (_, asks) => {
    expect([await asks()].flat()).toMatchObject([{ state: 'started' }])
    await isReadOn('a')
  })

  test('on the commit a rebase pushes meanwhile', async () => {
    model.hold()
    await ask()
    await modelAsked(2)
    await rebased(pull, 'b')
    model.release()
    await modelAsked(3)
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'a:superseded', 'b:completed'])
  })

  test('against a base branch the worker had not heard of', async () => {
    change(pull, { base: 'release' })
    expect(await ask()).toMatchObject({ state: 'started' })
    await isReadOn('a')
    // The webhook about that branch, which comes last here, asks for nothing more.
    await receivePullRequest(eventOf(pull, 'edited'), 'none')
    await allDone()
    expect(model.prompts).toHaveLength(2)
  })
})

describe('a layer of a stack whose base branch is another one now', () => {
  /** GitHub shows what was merged from below it as well, until it has pushed it. */
  const inBetween = `${addition('zero', 10)}${addition('one', 10)}`
  const timers = spyOn(globalThis, 'setTimeout')
  afterAll(() => timers.mockRestore())

  beforeEach(async () => {
    joins(pull, 60)
    change(pull, { diff: inBetween })
    model.prompts.length = 0
    timers.mockClear()
  })
  /** The minute counts from here: a clock that is moved before would only move its end. */
  const isWaiting = async () => {
    await until('its minute to begin', () =>
      timers.mock.calls.some(([, ms]) => ms === REBASE_PATIENCE_MS),
    )
    expect(model.prompts).toEqual([])
  }

  test('is read as it is when GitHub does not rebase it within a minute, which begins once', async () => {
    model.failures = 1
    model.hold()
    await retargeted(pull)
    await isWaiting()
    setSystemTime(Date.now() + REBASE_PATIENCE_MS)
    wakeReviewsOf(REF)
    await modelAsked(1)
    setSystemTime()
    model.release()
    await allDone()
    expect(model.prompts).toHaveLength(2)
    expect(await statuses()).toEqual(['a:completed', 'a:completed'])
    expect(await last()).toMatchObject({ baseRef: 'release', diffScope: 'full' })
  })

  test('is read at once when it comes rebased, though it changes something else now', async () => {
    await retargeted(pull)
    await isWaiting()
    await rebased(pull, 'b', addition('one', 10).replace('0.2', '0.3'))
    await modelAsked(1)
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'a:superseded', 'b:completed'])
  })

  test('is read at once for whoever asks', async () => {
    change(pull, { base: 'release' })
    await ask()
    await modelAsked(1)
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'a:completed'])
  })

  test('is read once it is rebased when somebody asked while it waited', async () => {
    await retargeted(pull)
    await isWaiting()
    expect(await ask()).toMatchObject({ state: 'running' })
    await rebased(pull, 'b', addition('one', 10))
    await modelAsked(1)
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'a:superseded', 'b:completed'])
  })
})
