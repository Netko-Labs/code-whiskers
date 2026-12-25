import { afterAll, beforeEach, expect, spyOn, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { AlertRuleCreateSchema, type RuleProject } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { createAlertRule, updateAlertRule } from '../src/alerts'
import { addOrganizations, addRule, NETKO, ruleOf } from './support'

const PROJECTS: RuleProject[] = [
  { projectId: 'shop', name: 'shop', repository: 'Netko/shop' },
  { projectId: 'lab', name: 'lab', repository: null },
  { projectId: 'paws', name: 'paws', repository: 'meow/paws' },
]
const fetched = spyOn(globalThis, 'fetch')
const whiskersAnswers = (answer: RuleProject[] | null) =>
  fetched.mockImplementation((async () =>
    answer
      ? Response.json(answer)
      : new Response('down', { status: 503 })) as unknown as typeof fetch)

const write = (projectIds: string[]) =>
  createAlertRule(
    'juan',
    AlertRuleCreateSchema.parse({
      installationId: NETKO,
      name: 'Shop',
      triggers: ['new_issue'],
      projectIds,
    }),
  )

beforeEach(async () => {
  studioEnvConfig.whiskers.internalToken = 'test-token'
  await emptyTestDatabase(db)
  await addOrganizations()
  whiskersAnswers(PROJECTS)
  fetched.mockClear()
})
afterAll(() => fetched.mockRestore())

test('a rule names projects of its own organization, or of nobody', async () => {
  expect(await write(['shop', 'lab'])).toMatchObject({ isWaiting: true })
  expect(await write(['shop', 'paws'])).toBe('foreign_project')
  expect(await write(['shop', 'deleted'])).toBe('foreign_project')
})

test('an edit is asked about what it adds, not about what the rule already watched', async () => {
  const id = await addRule({ projectIds: ['shop', 'paws'] })
  expect(await updateAlertRule('juan', id, { name: 'Both', projectIds: ['paws', 'shop'] })).toBe(
    'done',
  )
  expect(await updateAlertRule('juan', id, { projectIds: ['paws'] })).toBe('done')
  expect(fetched).not.toHaveBeenCalled()

  expect(await updateAlertRule('juan', id, { projectIds: ['paws', 'lab'] })).toBe('done')
  expect(await updateAlertRule('juan', id, { projectIds: ['lab', 'other'] })).toBe(
    'foreign_project',
  )
  expect(await ruleOf(id)).toMatchObject({ name: 'Both', projectIds: ['paws', 'lab'] })
})

test('while whiskers is away nothing new is taken on trust, and everything else still saves', async () => {
  whiskersAnswers(null)
  expect(await write(['shop'])).toBe('worker_away')
  expect(await write([])).toMatchObject({ isWaiting: true })
  const id = await addRule({ projectIds: ['shop'] })
  expect(await updateAlertRule('juan', id, { minLevel: 'fatal' })).toBe('done')
  expect(await updateAlertRule('juan', id, { projectIds: ['lab'] })).toBe('worker_away')
})
