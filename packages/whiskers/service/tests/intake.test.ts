import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { db } from '@code-whiskers/whiskers-repository'
import { admit, saveRefusals } from '../src/intake'
import { forgetFullBudgets } from '../src/intake/budgets'
import { perProject } from '../src/intake/utils'
import { forgetLimits } from '../src/limits/limits'
import { insertProject } from '../src/mutations'
import { addRefusals } from '../src/mutations/usage'
import { getProjects, getUsage } from '../src/queries'

const SECOND = 1_000
const MINUTE = 60 * SECOND
const { ingest } = whiskersEnvConfig
const before = { ...ingest }

beforeEach(async () => {
  forgetLimits()
  Object.assign(ingest, { errorsPerMinute: 60, telemetryPerMinute: 1_000 })
  await saveRefusals()
  await emptyTestDatabase(db)
})
afterAll(() => Object.assign(ingest, before))

const newProject = () => crypto.randomUUID()

/** How many of `times` errors that arrive in the same moment get in. */
const letIn = (project: string, times: number, now: number): number =>
  Array.from({ length: times }, () => admit(project, 'errors', 1, now)).filter(
    (refusal) => refusal === null,
  ).length

describe('what a project may send', () => {
  test('is a minute’s worth at once, and then as much as refills', () => {
    const project = newProject()
    expect(letIn(project, 100, 0)).toBe(60)
    expect(letIn(project, 100, 10 * SECOND)).toBe(10)
    expect(letIn(project, 100, 60 * MINUTE)).toBe(60)
  })

  test('says in whole seconds when the next one fits, and then it does', () => {
    const project = newProject()
    ingest.errorsPerMinute = 7
    letIn(project, 7, 0)
    expect(admit(project, 'errors', 1, 0)).toEqual({
      waitSeconds: 9,
      error:
        'this project is over its limit of 7 errors and deploy reports a minute; send this again in 9s',
    })
    expect(admit(project, 'errors', 1, 8 * SECOND)?.waitSeconds).toBe(1)
    expect(admit(project, 'errors', 1, 9 * SECOND)).toBeNull()
  })

  test('takes a batch of any size while something is left, which is worked off after', () => {
    const project = newProject()
    expect(admit(project, 'telemetry', 999, 0)).toBeNull()
    expect(admit(project, 'telemetry', 1_501, 0)).toBeNull()
    expect(admit(project, 'telemetry', 1, 0)?.waitSeconds).toBe(60)
    expect(admit(project, 'telemetry', 1, 60 * SECOND)?.waitSeconds).toBe(31)
    expect(admit(project, 'telemetry', 5_000, 91 * SECOND)).toBeNull()
  })

  test('is not used up by looking, by another project or by the other signal', () => {
    const [flooding, quiet] = [newProject(), newProject()]
    letIn(flooding, 100, 0)
    expect(admit(flooding, 'errors', 0, 0)).not.toBeNull()
    expect(admit(flooding, 'telemetry', 1, 0)).toBeNull()
    for (let look = 0; look < 100; look += 1) expect(admit(quiet, 'errors', 0, 0)).toBeNull()
    expect(letIn(quiet, 100, 0)).toBe(60)
  })

  test('follows a changed limit from the next request on', () => {
    const project = newProject()
    expect(letIn(project, 100, 0)).toBe(60)
    ingest.errorsPerMinute = 600
    expect(letIn(project, 100, SECOND)).toBe(10)
    ingest.errorsPerMinute = 1
    expect(letIn(project, 100, 60 * MINUTE)).toBe(1)
  })

  test('is remembered for no longer than somebody owes', () => {
    const far = 1_000 * MINUTE
    forgetFullBudgets(far)
    letIn(newProject(), 1, far)
    letIn(newProject(), 60, far)
    admit(newProject(), 'telemetry', 5_000, far)
    expect(forgetFullBudgets(far)).toBe(3)
    expect(forgetFullBudgets(far + SECOND)).toBe(2)
    expect(forgetFullBudgets(far + MINUTE)).toBe(1)
    expect(forgetFullBudgets(far + 5 * MINUTE)).toBe(0)
  })
})

describe('what was turned away', () => {
  const refuse = (project: string, times: number, now: number) => {
    for (let sent = 0; sent < times; sent += 1) admit(project, 'errors', 0, now)
  }

  test('is added to its day, and read back with the project alone', async () => {
    const [flooding, quiet] = ['7', '8']
    for (const id of [flooding, quiet]) {
      await insertProject({ id, name: id, publicKey: id.repeat(32) })
    }
    const yesterday = new Date(Date.now() - 24 * 60 * MINUTE).toISOString().slice(0, 10)
    await addRefusals([{ day: yesterday, projectId: quiet, signal: 'errors', count: 9 }])
    const now = 5_000 * MINUTE
    letIn(flooding, 60, now)
    refuse(flooding, 3, now)
    await saveRefusals()
    refuse(flooding, 2, now)
    admit(flooding, 'telemetry', 1_000, now)
    admit(flooding, 'telemetry', 1, now)
    await saveRefusals()
    await saveRefusals()

    const projects = await getProjects()
    expect(projects.map(({ id, refusedToday }) => [id, refusedToday])).toEqual([
      [flooding, { errors: 5, telemetry: 1, perMinute: { errors: 60, telemetry: 1_000 } }],
      [quiet, null],
    ])
    // An older console knows four kinds of volume, and these are none of them.
    const uncounted = { events: null, logs: null, spans: null, reviews: null, costUsd: null }
    expect(await getUsage(1)).toEqual([{ day: expect.any(String), ...uncounted }])
  })

  test('is kept for the next time while the database is away', async () => {
    const project = newProject()
    const now = 9_000 * MINUTE
    letIn(project, 60, now)
    refuse(project, 4, now)
    const away = spyOn(db, 'insert').mockImplementationOnce(() => {
      throw new Error('connection closed')
    })
    await expect(saveRefusals()).rejects.toThrow('connection closed')
    away.mockRestore()
    refuse(project, 1, now)
    expect(await saveRefusals()).toMatchObject([{ projectId: project, signal: 'errors', count: 5 }])
  })

  test('is one line for a project, however many days and signals it is about', () => {
    const lost = { projectId: '7', signal: 'errors', count: 2 } as const
    const totals = perProject([
      { ...lost, day: '2026-12-24' },
      { ...lost, day: '2026-12-25' },
      { ...lost, day: '2026-12-25', signal: 'telemetry' },
      { ...lost, day: '2026-12-25', projectId: '8' },
    ])
    expect([...totals]).toEqual([
      ['7', { errors: 4, telemetry: 2 }],
      ['8', { errors: 2, telemetry: 0 }],
    ])
  })
})
