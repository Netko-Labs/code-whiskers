import { beforeEach, expect, test } from 'bun:test'
import {
  AlertPreviewSchema,
  AlertRuleCreateSchema,
  AlertRuleUpdateSchema,
  alertFiring,
  alertRule,
  integration,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  createAlertRule,
  deleteAlertRule,
  getAlertFiringsForUser,
  getAlertRuleForUser,
  getAlertRulesForUser,
  previewAlertRule,
  updateAlertRule,
} from '../src/alerts'
import { createIntegration } from '../src/integrations'
import { addDestination, addOrganizations, addRule, hookUrl, MEOW, NETKO, ruleOf } from './support'

const DRAFT = { installationId: NETKO, name: 'New issues', triggers: ['new_issue'] }

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addOrganizations()
})

test('a rule and what it sent are out of reach for people outside its organization', async () => {
  const id = await addRule()
  await db.insert(alertFiring).values({
    ruleId: id,
    installationId: NETKO,
    title: 'New issue in shop',
    text: '',
    status: 'failed',
  })
  const before = await ruleOf(id)

  expect(await getAlertRulesForUser('ana')).toEqual([])
  expect(await getAlertRuleForUser('ana', id)).toBeNull()
  expect(await getAlertFiringsForUser('ana', { ruleId: id, limit: 20 })).toEqual([])
  expect(await updateAlertRule('ana', id, { isMuted: true })).toBe('missing')
  expect(await deleteAlertRule('ana', id)).toBe(false)

  expect(await ruleOf(id)).toEqual(before)
  expect(await getAlertRulesForUser('juan')).toMatchObject([{ id }])
  expect(await getAlertFiringsForUser('juan', { limit: 20 })).toMatchObject([{ ruleId: id }])
})

test('nobody sets anything up for an organization they are not in, or tries it on its errors', async () => {
  expect(await createAlertRule('ana', AlertRuleCreateSchema.parse(DRAFT))).toBe('missing')
  expect(await previewAlertRule('ana', AlertPreviewSchema.parse(DRAFT))).toBe('forbidden')
  const destination = { installationId: NETKO, name: 'mine', url: hookUrl('mine') }
  expect(await createIntegration('ana', { ...destination, kind: 'webhook' })).toBeNull()
  expect(await db.$count(alertRule)).toBe(0)
  expect(await db.$count(integration)).toBe(0)
})

test('a rule takes no destination of another organization, neither when it is made nor later', async () => {
  const [ops, theirs] = [await addDestination('ops'), await addDestination('theirs', MEOW)]
  const both = { notifyAll: false, destinationIds: [theirs, ops] }

  const made = await createAlertRule('juan', AlertRuleCreateSchema.parse({ ...DRAFT, ...both }))
  if (typeof made === 'string') throw new Error(made)
  expect((await ruleOf(made.id)).destinationIds).toEqual([ops])

  await updateAlertRule('juan', made.id, AlertRuleUpdateSchema.parse(both))
  expect((await ruleOf(made.id)).destinationIds).toEqual([ops])
})
