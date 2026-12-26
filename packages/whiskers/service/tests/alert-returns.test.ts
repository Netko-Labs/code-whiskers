import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { releaseTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { evaluateRule, previewCondition } from '../src/alerts'
import {
  addEvent,
  addIssue,
  addProject,
  addReview,
  ago,
  DAY,
  HOUR,
  MIN,
  NOW,
  rule,
} from './support/alerts'

const REGRESSED = { triggers: ['issue_regressed' as const] }
const IN_PRODUCTION = { ...REGRESSED, environment: 'production' }

const refsOf = async (patch: Parameters<typeof rule>[0]) =>
  (await evaluateRule(rule(patch), NOW)).firings.map((firing) => firing.subject.ref)
const previewOf = async (patch: Parameters<typeof rule>[0]) =>
  (await previewCondition(rule(patch), NOW)).count

const addRelease = (version: string, firstSeen: Date) =>
  db.insert(releaseTable).values({ projectId: '1', version, firstSeen })

/** Resolved, and back since staging saw it fail in 1.4.0. */
async function backInStaging(patch: Parameters<typeof addIssue>[0] = {}, at = ago(2 * HOUR)) {
  const id = await addIssue({ firstSeen: ago(9 * DAY), regressedAt: at, ...patch })
  await addEvent(id, { release: '1.3.0', receivedAt: ago(9 * DAY) })
  await addEvent(id, { environment: 'staging', release: '1.4.0', receivedAt: at })
  return id
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addProject()
  await addRelease('1.3.0', ago(10 * DAY))
  await addRelease('1.4.0', ago(DAY))
})

describe('an issue that came back in staging', () => {
  test('is told to production the day production sees it', async () => {
    const id = await backInStaging()
    expect(await refsOf(IN_PRODUCTION)).toEqual([])
    await addEvent(id, { release: '1.4.0' })

    expect((await evaluateRule(rule(IN_PRODUCTION), NOW)).firings).toEqual([
      {
        title: 'Regressed: TypeError: boom',
        text: 'Back after a resolve · in 1.4.0 · production.',
        path: `/console/issues/${id}`,
        trigger: 'issue_regressed',
        subject: { kind: 'issue', ref: id },
        projectId: '1',
      },
    ])
    expect(await previewOf(IN_PRODUCTION)).toBe(1)
  })

  test('is left to studio by the rules that its event passed', async () => {
    const id = await backInStaging({}, ago(MIN))
    await addEvent(id, { environment: 'staging', release: '1.4.0', receivedAt: ago(MIN / 2) })
    expect(await refsOf(REGRESSED)).toEqual([])
    expect(await refsOf({ ...REGRESSED, environment: 'staging' })).toEqual([])
    expect(await previewOf({ ...REGRESSED, environment: 'staging' })).toBe(1)
  })

  test('is not told again by the next event there', async () => {
    const id = await backInStaging()
    await addEvent(id, { release: '1.4.0', receivedAt: ago(HOUR) })
    await addEvent(id, { release: '1.4.0' })
    expect(await refsOf(IN_PRODUCTION)).toEqual([])
    expect(await previewOf(IN_PRODUCTION)).toBe(1)
  })

  test('is not back in production while only the release from before the fix fails there', async () => {
    const id = await backInStaging()
    await addEvent(id, { release: '1.3.0', receivedAt: ago(HOUR) })
    await addEvent(id, { release: '1.3.0' })
    expect(await refsOf(IN_PRODUCTION)).toEqual([])
    expect(await previewOf(IN_PRODUCTION)).toBe(0)

    await addEvent(id, { release: '1.4.0' })
    expect(await refsOf(IN_PRODUCTION)).toEqual([id])
  })

  test('a warning already places the older release in production for an error rule', async () => {
    await addRelease('1.3.8', ago(3 * DAY))
    await addEvent(await addIssue(), {
      release: '1.3.8',
      level: 'warning',
      receivedAt: ago(2 * DAY),
    })
    const id = await backInStaging()
    const errors = { ...IN_PRODUCTION, minLevel: 'error' as const }
    await addEvent(id, { release: '1.3.8' })
    expect(await refsOf(errors)).toEqual([])
    expect(await previewOf(errors)).toBe(0)

    await addEvent(id, { release: '1.4.0', level: 'warning' })
    expect(await refsOf(errors)).toEqual([])
    await addEvent(id, { release: '1.4.0' })
    expect(await refsOf(errors)).toEqual([id])
    expect(await previewOf(errors)).toBe(1)
  })

  test('counts by a release that staging had before, once production has it', async () => {
    await addRelease('1.3.9', ago(2 * DAY))
    const id = await backInStaging()
    await addEvent(id, { release: '1.3.9' })
    expect(await refsOf(IN_PRODUCTION)).toEqual([id])
  })

  test('an archive ends the pending return, even when it has since run out', async () => {
    for (const patch of [{ status: 'archived' }, { unarchivedAt: ago(HOUR) }] as const) {
      await addEvent(await backInStaging(patch), { release: '1.4.0' })
    }
    expect(await refsOf(IN_PRODUCTION)).toEqual([])
    expect(await previewOf(IN_PRODUCTION)).toBe(0)
    expect(await previewOf({ ...REGRESSED, environment: 'staging' })).toBe(2)

    const again = await backInStaging({ unarchivedAt: ago(DAY) })
    await addEvent(again, { release: '1.4.0' })
    expect(await refsOf(IN_PRODUCTION)).toEqual([again])
    expect(await previewOf(IN_PRODUCTION)).toBe(1)
  })

  test('stays quiet once somebody archived or resolved it again', async () => {
    for (const status of ['archived', 'resolved'] as const) {
      await addEvent(await backInStaging({ status }), { release: '1.4.0' })
    }
    expect(await refsOf(IN_PRODUCTION)).toEqual([])
  })

  test('is nobody’s news when the event that brought it back is gone', async () => {
    const id = await addIssue({ firstSeen: ago(90 * DAY), regressedAt: ago(60 * DAY) })
    await addEvent(id, { release: '1.4.0' })
    expect(await refsOf(IN_PRODUCTION)).toEqual([])
  })
})

/** New issues, one a millisecond. */
async function addBacklog(size: number, at: Date) {
  for (let index = 0; index < size; index += 1) {
    const seen = new Date(at.getTime() + index)
    await addEvent(await addIssue({ firstSeen: seen, lastSeen: seen }), { receivedAt: seen })
  }
}

test('a return that a backlog would outlast is told while a pass still looks back to it', async () => {
  const at = ago(5 * MIN)
  await addBacklog(400, at)
  const returned = await backInStaging({ lastSeen: NOW })
  await addEvent(returned, { release: '1.4.0', receivedAt: new Date(at.getTime() + 400) })
  const both = rule({
    ...IN_PRODUCTION,
    triggers: ['new_issue', 'issue_regressed'],
    lastEvaluatedAt: null,
  })
  const told: string[] = []
  for (let pass = 0; pass < 15; pass += 1) {
    const { firings, cursor } = await evaluateRule(both, new Date(NOW.getTime() + pass * MIN))
    both.lastEvaluatedAt = cursor.toISOString()
    told.push(...firings.map(({ subject }) => subject.ref))
  }
  expect(told).toContain(returned)
})

test('a backlog holds later regressions and reviews until the rule reaches them', async () => {
  const at = ago(5 * MIN)
  await addBacklog(103, at)
  const returned = await backInStaging()
  await addEvent(returned, { release: '1.4.0', receivedAt: new Date(at.getTime() + 101) })
  const failed = await addReview({ status: 'failed' })
  const cleared = await addReview({ loopVerdict: 'mergeable' })
  const combined = rule({
    ...IN_PRODUCTION,
    triggers: ['review_failed', 'issue_regressed', 'new_issue', 'mergeable'],
    lastEvaluatedAt: null,
    actionIntervalMinutes: 5,
  })
  const told: string[] = []
  for (let pass = 0; pass < 6; pass += 1) {
    const result = await evaluateRule(combined, new Date(NOW.getTime() + pass * MIN))
    combined.lastEvaluatedAt = result.cursor.toISOString()
    if (pass < 5)
      expect(result.firings.every((firing) => firing.trigger === 'new_issue')).toBe(true)
    told.push(...result.firings.map(({ subject }) => subject.ref))
  }
  expect(told).toHaveLength(106)
  expect(new Set(told).size).toBe(106)
  expect(told).toContain(returned)
  expect(told).toContain(failed)
  expect(told).toContain(cleared)
  expect(await previewOf(combined)).toBe(106)
})
