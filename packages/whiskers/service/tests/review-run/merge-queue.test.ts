import { beforeEach, describe, expect, spyOn, test } from 'bun:test'
import type { MergeGroupEvent } from '@code-whiskers/whiskers-domain'
import * as access from '../../src/github-access'
import { answerMergeQueue, applyDecision, requestReview } from '../../src/review'
import {
  allDone,
  checkOf,
  during,
  EVERY_ATTEMPT,
  type FakePull,
  model,
  modelAsked,
  openPull,
  pushed,
  REF,
  readPull,
  refuse,
  sha,
  studio,
  useFakeWorld,
} from './support'

/** The commit the queue built. */
const QUEUED = sha('e')
const LINK = '[#1](https://github.com/acme/shop/pull/1)'

const groupOf = (number: number | string, base = 'main'): MergeGroupEvent => ({
  action: 'checks_requested',
  merge_group: {
    head_sha: QUEUED,
    head_ref: `refs/heads/gh-readonly-queue/${base}/pr-${number}-${sha('0')}`,
  },
  repository: { id: 900, full_name: 'acme/shop' },
})
const queued = (number: number | string = 1, base?: string) =>
  answerMergeQueue(groupOf(number, base))
const said = () => checkOf(QUEUED)

useFakeWorld()

let pull: FakePull
beforeEach(() => {
  pull = openPull()
})

describe("the commit of a merge queue gets the reviewer's check", () => {
  test('green, with what the review of the pull request says, and no model reads it', async () => {
    await readPull(pull)
    const asked = model.prompts.length
    expect(await queued()).toBe('success')
    expect(model.prompts).toHaveLength(asked)
    const own = checkOf(pull.head)?.output
    expect(said()).toMatchObject({
      name: 'code-whiskers review',
      about: '1',
      status: 'completed',
      conclusion: 'success',
      output: { title: `#1: ${own?.title}`, text: own?.text },
    })
    expect(said()?.output?.summary).toStartWith(`What the review of ${LINK} says.`)
    expect(said()?.output?.summary).toEndWith(own?.summary ?? 'its own summary')
  })

  test('red while a blocker is open, and it says which pull request holds the queue', async () => {
    await readPull(pull, 'Rounds twice')
    expect(await queued()).toBe('failure')
    expect(said()).toMatchObject({ about: '1', status: 'completed', conclusion: 'failure' })
    expect(said()?.output?.title).toStartWith('#1 holds the queue: Needs changes — round 1')
    expect(said()?.output?.summary).toStartWith(`${LINK} may not be merged yet.`)
    expect(said()?.output?.summary).toContain('Rounds twice')
  })

  test('green once that blocker is dismissed in the console, though its row is kept', async () => {
    await readPull(pull, 'Rounds twice')
    studio.dismiss('Rounds twice')
    await applyDecision(REF)
    expect(await queued()).toBe('success')
    expect(said()?.output?.summary).not.toContain('Rounds twice')
  })

  // Red would throw a pull request out of the queue whose own check is green.
  test('no answer while studio is silent about a dismissal, so that it is asked again', async () => {
    await readPull(pull, 'Rounds twice')
    studio.dismiss('Rounds twice')
    await applyDecision(REF)
    studio.leave()
    await expect(queued()).rejects.toThrow('which findings were dismissed')
    expect(said()).toBeUndefined()
    studio.comeBack()
    expect(await queued()).toBe('success')
  })

  test.each([
    ['success', []],
    ['failure', ['Rounds twice']],
  ] as const)(
    '%s without studio when nothing hangs on what it would say',
    async (answer, titles) => {
      await readPull(pull, ...titles)
      studio.leave()
      expect(await queued()).toBe(answer)
    },
  )

  test('red for a blocker brought back a moment ago', async () => {
    await readPull(pull, 'Rounds twice')
    studio.dismiss('Rounds twice')
    await applyDecision(REF)
    studio.dismiss('Rounds twice')
    expect(await queued()).toBe('failure')
  })

  test('also for a base branch with slashes in its name', async () => {
    await readPull(pull)
    expect(await queued(1, 'release/2.x')).toBe('success')
  })

  // With "merge when ready" the queue asks within the second in which the check turns green.
  test('green though the review is still being closed when the queue asks', async () => {
    let answer: string | undefined
    during(/PATCH .*\/check-runs\/\d+$/, async () => {})
    during(/PATCH .*\/check-runs\/\d+$/, async () => {
      answer = await queued()
    })
    await readPull(pull)
    expect(answer).toBe('success')
  })

  test('green though a dismissal is still being told when the queue asks', async () => {
    await readPull(pull, 'Rounds twice')
    studio.dismiss('Rounds twice')
    let answer: ReturnType<typeof queued> | undefined
    during(/POST .*\/pulls\/1\/reviews$/, async () => {
      expect(checkOf(pull.head)?.conclusion).toBe('success')
      answer = queued()
      await Bun.sleep(100)
    })
    await applyDecision(REF)
    expect(await answer).toBe('success')
  })
})

describe('a verdict that was to be replaced clears nothing', () => {
  test('while the pull request is being read again', async () => {
    await readPull(pull)
    model.hold()
    await requestReview(REF)
    await modelAsked(2)
    expect(await queued()).toBe('failure')
    expect(said()?.output?.title).toBe('#1 holds the queue: its review has not ended')
    expect(said()?.output?.summary).toContain('Once the check on the pull request is green')
  })

  test('nor when the last review of it broke', async () => {
    await readPull(pull)
    model.failures = EVERY_ATTEMPT
    await requestReview(REF)
    await allDone()
    expect(await queued()).toBe('failure')
    expect(said()?.output?.title).toBe('#1 holds the queue: its last review broke')
  })

  test('nor for a push the repository was paused for', async () => {
    await readPull(pull)
    studio.pause('acme/shop')
    await pushed(pull, sha('b'))
    studio.resumeAll()
    expect(await queued()).toBe('failure')
    expect(said()?.output?.title).toBe('#1 holds the queue: it has changed since its last review')
  })
})

describe('nothing to go by holds no queue, and the check says why', () => {
  test('a paused repository, whatever was said of the pull request before', async () => {
    await readPull(pull, 'Rounds twice')
    studio.pause('acme/shop')
    expect(await queued()).toBe('neutral')
    expect(said()).toMatchObject({ about: '1', conclusion: 'neutral' })
    expect(said()?.output?.summary).toStartWith('Reviews are paused for this repository.')
  })

  test('a pull request nobody reviewed', async () => {
    expect(await queued(7)).toBe('neutral')
    expect(said()?.output).toMatchObject({
      title: '#7: not reviewed',
      summary: expect.stringContaining('https://github.com/acme/shop/pull/7'),
    })
  })

  test('a branch that names no pull request', async () => {
    await readPull(pull)
    expect(await queued('one')).toBe('neutral')
    expect(said()).toMatchObject({ about: '', status: 'completed', conclusion: 'neutral' })
    expect(said()?.output?.summary).toContain('/pr-one-')
  })
})

test('a check GitHub does not take is no answer: whoever asked is told', async () => {
  await readPull(pull)
  refuse(/POST .*\/check-runs$/, 502)
  await expect(queued()).rejects.toThrow('refused')
  expect(said()).toBeUndefined()
})

test('an instance without an App says nothing: GitHub takes a check from nobody else', async () => {
  await readPull(pull)
  const app = spyOn(access, 'hasGithubApp').mockReturnValue(false)
  expect(await queued().finally(() => app.mockRestore())).toBeUndefined()
  expect(said()).toBeUndefined()
})
