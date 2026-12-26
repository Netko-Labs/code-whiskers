import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { evaluateRule } from '../src/alerts'
import { UNTITLED_EVENT } from '../src/tracker'
import { addEvent, addIssue, addProject, ago, DAY, HOUR, MIN, NOW, rule } from './support/alerts'

// test-event.test.ts replaces `ingestEvent` for the whole process; the query asks for its own copy.
const INGEST = '../src/mutations/tracker/ingest-event.ts?unmocked'
const { ingestEvent }: typeof import('../src/mutations/tracker/ingest-event') = await import(INGEST)

const refsOf = async (patch: Parameters<typeof rule>[0], now = NOW) =>
  (await evaluateRule(rule(patch), now)).firings.map((firing) => firing.subject.ref)

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addProject()
})

describe('a new issue', () => {
  test('is new to production the day production first sees it, however old it is elsewhere', async () => {
    const id = await addIssue({ firstSeen: ago(9 * DAY) })
    await addEvent(id, { environment: 'staging', receivedAt: ago(9 * DAY) })
    await addEvent(id, { environment: 'production', receivedAt: ago(MIN) })

    expect(await refsOf({ environment: 'production' })).toEqual([id])
    expect(await refsOf({ environment: 'staging' })).toEqual([])
    expect(await refsOf({})).toEqual([])
  })

  test('is not news again when production has seen it before', async () => {
    const id = await addIssue({ firstSeen: ago(9 * DAY) })
    await addEvent(id, { receivedAt: ago(3 * DAY) })
    await addEvent(id, { receivedAt: ago(MIN) })
    expect(await refsOf({ environment: 'production' })).toEqual([])
  })

  test('counts from the first event of the release and of the level', async () => {
    const id = await addIssue({ firstSeen: ago(9 * DAY) })
    await addEvent(id, { release: '1.0', level: 'warning', receivedAt: ago(9 * DAY) })
    await addEvent(id, { release: '1.1', level: 'error', receivedAt: ago(MIN) })
    expect(await refsOf({ release: '1.1' })).toEqual([id])
    expect(await refsOf({ release: '1.0' })).toEqual([])
    expect(await refsOf({ minLevel: 'error' })).toEqual([id])
    expect(await refsOf({ minLevel: 'warning' })).toEqual([])
  })

  test('is not one whose old events were pruned', async () => {
    const id = await addIssue({ firstSeen: ago(200 * DAY) })
    await addEvent(id, { receivedAt: ago(MIN) })
    expect(await refsOf({})).toEqual([])
  })

  test('stays quiet once somebody archived or resolved it', async () => {
    for (const status of ['archived', 'resolved'] as const) {
      const id = await addIssue({ status })
      await addEvent(id, {})
    }
    expect(await refsOf({})).toEqual([])
  })

  test('says what broke, where in the code, and in which release', async () => {
    const id = await addIssue({ culprit: 'src/pay.ts:charge' })
    await addEvent(id, { release: 'shop@2.0' })
    const { firings } = await evaluateRule(rule({}), NOW)
    expect(firings[0]).toMatchObject({
      title: 'New issue in shop-1',
      text: 'TypeError: boom\nsrc/pay.ts:charge\nproduction · shop@2.0',
      path: `/console/issues/${id}`,
      projectId: '1',
    })
  })

  test.each(['srv/shop/index.php:', 'srv/shop/index.php:?'])(
    'says the file alone where the function has no name: %s',
    async (culprit) => {
      await addEvent(await addIssue({ culprit }), {})
      const { firings } = await evaluateRule(rule({}), NOW)
      expect(firings[0]?.text).toBe('TypeError: boom\nsrv/shop/index.php\nproduction')
    },
  )

  test('a storm goes out a pass at a time, without a gap', async () => {
    const ids: string[] = []
    for (let index = 0; index < 25; index += 1) {
      // The 20th and the 21st come in the same instant, one on each side of the cut.
      const at = new Date(ago(20_000).getTime() + (index < 20 ? index : index - 1))
      const made = new Date(at.getTime() - 5)
      const id = await addIssue({ firstSeen: made, lastSeen: made })
      await addEvent(id, { receivedAt: at })
      ids.push(id)
    }
    const first = await evaluateRule(rule({}), NOW)
    const resumed = rule({ lastEvaluatedAt: first.cursor.toISOString() })
    const second = await evaluateRule(resumed, new Date(NOW.getTime() + MIN))
    // Both events at the cut wait for the next pass.
    expect([first, second].map(({ firings }) => firings.length)).toEqual([19, 6])
    const told = [...first.firings, ...second.firings].map(({ subject }) => subject.ref)
    expect(told.slice(0, 19)).toEqual(ids.slice(0, 19))
    expect(new Set(told)).toEqual(new Set(ids))
  })

  test('a storm in a single instant does not hold back what comes after it', async () => {
    const at = ago(20_000)
    for (let index = 0; index < 25; index += 1) {
      await addEvent(await addIssue({ firstSeen: at, lastSeen: at }), { receivedAt: at })
    }
    const later = new Date(at.getTime() + 1)
    const next = await addIssue({ firstSeen: later, lastSeen: later })
    await addEvent(next, { receivedAt: later })
    const first = await evaluateRule(rule({}), NOW)
    expect(first.firings).toHaveLength(20)
    const resumed = rule({ lastEvaluatedAt: first.cursor.toISOString() })
    const second = await evaluateRule(resumed, new Date(NOW.getTime() + MIN))
    expect(second.firings.map(({ subject }) => subject.ref)).toEqual([next])
  })
})

describe('text from an error', () => {
  const now = () => new Date(Date.now() + 1_000)
  const fresh = () => rule({ lastEvaluatedAt: null })

  test('of 2,500 characters still alerts, cut to what studio stores, culprit kept', async () => {
    const value = `Failed query: ${'insert into orders values ($1, $2) '.repeat(80)}`
    await ingestEvent('1', {
      event_id: 'a'.repeat(32),
      exception: {
        values: [
          {
            type: 'DrizzleQueryError',
            value: value.slice(0, 2_500),
            stacktrace: { frames: [{ filename: 'db.ts', function: 'save', in_app: true }] },
          },
        ],
      },
    })
    const { firings } = await evaluateRule(fresh(), now())
    expect(firings).toHaveLength(1)
    expect(firings[0]?.text.length).toBeLessThanOrEqual(2_000)
    expect(firings[0]?.text).toStartWith('DrizzleQueryError: Failed query')
    expect(firings[0]?.text).toEndWith('\ndb.ts:save')
  })

  test('that is empty still alerts, with words in it', async () => {
    const id = await addIssue({ title: '  ' })
    await addEvent(id, { environment: null })
    const { firings } = await evaluateRule(rule({}), NOW)
    expect(firings[0]?.text).toBe(UNTITLED_EVENT)
  })

  test('never leaves half a character behind', async () => {
    const id = await addIssue({ title: '🐭'.repeat(1_500) })
    await addEvent(id, { environment: null })
    const text = (await evaluateRule(rule({}), NOW)).firings[0]?.text ?? ''
    expect(text.length).toBeLessThanOrEqual(2_000)
    expect(text).toEndWith('🐭…')
    expect(text.isWellFormed()).toBe(true)
  })
})

describe('a spike', () => {
  const spike = { triggers: ['issue_frequency' as const], threshold: 3 }

  test('is an open issue over the threshold; one a human set aside is not', async () => {
    const open = await addIssue()
    const set = {
      archived: await addIssue({ status: 'archived' }),
      resolved: await addIssue({ status: 'resolved', resolvedInRelease: '1.0' }),
    }
    for (const id of [open, set.archived, set.resolved]) {
      for (let index = 0; index < 3; index += 1) await addEvent(id, { receivedAt: ago(5 * MIN) })
    }
    const evaluation = await evaluateRule(rule(spike), NOW)
    expect(evaluation.firings.map((firing) => firing.subject.ref)).toEqual([open])
    expect(evaluation.isActive).toBe(true)
  })

  test('archived noise does not use up the firings of a pass', async () => {
    for (let index = 0; index < 20; index += 1) {
      const id = await addIssue({ status: 'archived' })
      for (let event = 0; event < 4; event += 1) await addEvent(id, {})
    }
    const quiet = await addIssue()
    for (let event = 0; event < 3; event += 1) await addEvent(quiet, {})
    expect(await refsOf(spike)).toEqual([quiet])
  })

  test('long titles leave room for the count', async () => {
    const id = await addIssue({ title: 'x'.repeat(9_000) })
    for (let event = 0; event < 3; event += 1) await addEvent(id, {})
    const { firings } = await evaluateRule(rule(spike), NOW)
    expect(firings[0]?.text.length).toBeLessThanOrEqual(2_000)
    expect(firings[0]?.text.endsWith('\n3 events in 60 min (threshold 3)')).toBe(true)
  })
})

describe('a noisy project', () => {
  test('comes before the ones that are less so', async () => {
    for (const [id, events] of [
      ['2', 1],
      ['3', 3],
      ['4', 2],
    ] as const) {
      await addProject(id)
      const issue = await addIssue({ projectId: id })
      for (let index = 0; index < events; index += 1) await addEvent(issue, { projectId: id })
    }
    const { firings } = await evaluateRule(rule({ triggers: ['error_rate'] }), NOW)
    expect(firings.map(({ subject }) => subject.ref)).toEqual(['3', '4', '2'])
  })

  test('counts archived issues too, and names what it is made of', async () => {
    const loud = await addIssue({ title: 'Timeout', status: 'archived' })
    const quiet = await addIssue({ title: 'TypeError: boom' })
    for (let event = 0; event < 5; event += 1) await addEvent(loud, { receivedAt: ago(HOUR / 2) })
    await addEvent(quiet, {})
    const { firings } = await evaluateRule(rule({ triggers: ['error_rate'], threshold: 6 }), NOW)
    expect(firings).toEqual([
      {
        title: '6 errors in 60 min in shop-1',
        text: 'Over the threshold of 6.\n5 × Timeout\n1 × TypeError: boom',
        path: '/console/issues?scope=project%3A1',
        trigger: 'error_rate',
        subject: { kind: 'project', ref: '1' },
        projectId: '1',
      },
    ])
  })
})

describe('what a rule watches', () => {
  test.each(['new_issue', 'issue_frequency', 'error_rate'] as const)(
    'is the projects it names, or else all of its installation: %s',
    async (trigger) => {
      await addProject('2')
      await addProject('3', 'meow/shop')
      await addProject('4', null)
      for (const projectId of ['1', '2', '3', '4']) {
        await addEvent(await addIssue({ projectId }), { projectId })
      }
      const watched = async (projectIds: string[]) => {
        const { firings } = await evaluateRule(rule({ triggers: [trigger], projectIds }), NOW)
        return firings.map((firing) => firing.projectId).sort()
      }
      expect(await watched([])).toEqual(['1', '2', '4'])
      expect(await watched(['2'])).toEqual(['2'])
    },
  )
})
