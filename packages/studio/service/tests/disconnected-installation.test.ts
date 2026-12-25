import { beforeEach, describe, expect, test } from 'bun:test'
import {
  alertRule,
  integration,
  organization,
  organizationMember,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eq } from 'drizzle-orm'
import { armRulesAwaitingDestination, createDefaultRules } from '../src/alerts'
import { decideInstallation } from '../src/mutations'

const NETKO = 1
const ACME = 2

const disconnect = () => decideInstallation('juan', ACME, false)
const letBackIn = () => decideInstallation('juan', ACME, true)

const addDestination = async (installationId: number) => {
  await db
    .insert(integration)
    .values({ installationId, kind: 'slack', name: 'ops', urlEncrypted: 'x', urlHost: 'slack.com' })
  await armRulesAwaitingDestination(installationId)
}

const rulesOf = async (installationId: number) =>
  await db
    .select({ projectIds: alertRule.projectIds, state: alertRule.state })
    .from(alertRule)
    .where(eq(alertRule.installationId, installationId))

const projectCreated = (projectId: string, repository: string | null) =>
  createDefaultRules({ projectId, name: projectId, repository })

const projectMoved = (projectId: string, repository: string, previousRepository: string) =>
  createDefaultRules({ projectId, name: projectId, repository, previousRepository })

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db.insert(user).values({ id: 'juan', name: 'Juan', email: 'juan@netko.test' })
  await db.insert(organization).values([
    { installationId: NETKO, login: 'netko', accountType: 'Organization' },
    { installationId: ACME, login: 'acme', accountType: 'Organization' },
  ])
  await db.insert(organizationMember).values([
    { installationId: NETKO, userId: 'juan' },
    { installationId: ACME, userId: 'juan' },
  ])
})

describe('a disconnected account', () => {
  test('is told about no project created after it left, linked to it or to nothing', async () => {
    await addDestination(ACME)
    await disconnect()

    await projectCreated('unlinked', null)
    await projectCreated('linked', 'acme/shop')
    expect(await rulesOf(ACME)).toEqual([])
    expect(await rulesOf(NETKO)).toMatchObject([{ projectIds: ['unlinked'] }])
  })

  test('comes back with its alerts muted until someone turns them on', async () => {
    await addDestination(ACME)
    await projectCreated('shop', 'acme/shop')
    expect(await rulesOf(ACME)).toMatchObject([{ state: 'armed' }])

    await disconnect()
    await letBackIn()
    await addDestination(ACME)
    expect(await rulesOf(ACME)).toMatchObject([{ state: 'muted' }])
  })

  test('comes back with a rule that never had a destination still waiting for one', async () => {
    await projectCreated('shop', 'acme/shop')
    await disconnect()
    await letBackIn()
    expect(await rulesOf(ACME)).toMatchObject([{ state: 'waiting' }])

    await addDestination(ACME)
    expect(await rulesOf(ACME)).toMatchObject([{ state: 'armed' }])
  })

  test('leaves no mute behind on a project that goes to somebody else', async () => {
    await addDestination(ACME)
    await projectCreated('shop', 'acme/shop')
    await projectCreated('till', 'acme/till')
    await disconnect()

    await projectMoved('shop', 'netko/shop', 'acme/shop')
    expect(await rulesOf(NETKO)).toMatchObject([{ projectIds: ['shop'], state: 'waiting' }])
    await addDestination(NETKO)
    expect(await rulesOf(NETKO)).toMatchObject([{ projectIds: ['shop'], state: 'armed' }])

    await projectMoved('till', 'netko/till', 'acme/till')
    expect((await rulesOf(NETKO)).map(({ state }) => state)).toEqual(['armed', 'armed'])
    expect(await rulesOf(ACME)).toEqual([])
  })
})
