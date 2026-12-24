import { beforeEach, describe, expect, test } from 'bun:test'
import {
  alertRule,
  memoryNote,
  organization,
  organizationMember,
  repository,
  setting,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { decideInstallation, forgetInstallation, seeInstallation } from '../src/mutations'
import {
  getInstallationStanding,
  getInstallations,
  getMembers,
  getOrganizationsForUser,
  getRepositoriesForUser,
  getRepositoryWatch,
  hasInstanceAccess,
  isInstallationMember,
} from '../src/queries'
import {
  type Installed,
  NETKO,
  PERSONAL,
  STRANGER,
  signsIn,
  statusOf,
  webhookFrom,
} from './support/installed'

/** An instance that ran before installations were approved, with nothing written down about them. */
const forgetTheList = () => db.delete(setting)

beforeEach(async () => {
  await emptyTestDatabase(db)
})

describe('a fresh instance', () => {
  test('the first installation approves itself; the next one waits, whoever brings it', async () => {
    expect(await signsIn('juan', NETKO, PERSONAL)).toMatchObject({
      organizations: 1,
      waiting: ['juan'],
    })
    expect(await hasInstanceAccess('juan')).toBe(true)

    expect(await signsIn('mallory', STRANGER)).toMatchObject({
      organizations: 0,
      repositories: 0,
      waiting: ['mallory'],
    })
    expect(await hasInstanceAccess('mallory')).toBe(false)
  })

  test('its first webhook is let in, so reviews start before anyone signs in', async () => {
    await seeInstallation(webhookFrom(NETKO, 'juan'))
    expect(await getInstallationStanding(NETKO.id)).toEqual({ isApproved: true, isKnown: true })
    await seeInstallation(webhookFrom(STRANGER, 'mallory'))
    expect(await getInstallationStanding(STRANGER.id)).toEqual({ isApproved: false, isKnown: true })

    await signsIn('juan', NETKO)
    expect(await statusOf(NETKO.id)).toEqual(['approved'])
  })

  test("a stranger's webhook that came first keeps no way in once someone connects GitHub", async () => {
    await seeInstallation(webhookFrom(STRANGER, 'mallory'))
    await signsIn('juan', NETKO)
    expect(await getInstallationStanding(NETKO.id)).toMatchObject({ isApproved: true })
    expect(await getInstallationStanding(STRANGER.id)).toEqual({ isApproved: false, isKnown: true })

    await signsIn('mallory', STRANGER)
    expect(await hasInstanceAccess('mallory')).toBe(false)
  })

  test('an installation removed before anyone signed in leaves the first place to the next', async () => {
    await seeInstallation(webhookFrom(STRANGER, 'mallory'))
    await forgetInstallation(STRANGER.id)
    await seeInstallation(webhookFrom(NETKO, 'juan'))
    expect(await getInstallationStanding(NETKO.id)).toMatchObject({ isApproved: true })
    expect(await getInstallationStanding(STRANGER.id)).toEqual({
      isApproved: false,
      isKnown: false,
    })
  })
})

describe('an instance from before approvals', () => {
  beforeEach(async () => {
    await signsIn('juan', NETKO, PERSONAL)
    await signsIn('ana', NETKO)
    await decideInstallation('juan', PERSONAL.id, true)
    await signsIn('juan', NETKO, PERSONAL)
    await forgetTheList()
  })

  test('locks nobody out: everything it was connected to counts as approved', async () => {
    expect(await hasInstanceAccess('juan')).toBe(true)
    expect(await hasInstanceAccess('ana')).toBe(true)
    expect(await getInstallationStanding(PERSONAL.id)).toMatchObject({ isApproved: true })
    expect((await getMembers()).map((m) => m.id)).toEqual(['ana', 'juan'])
  })

  test('the next installation waits, and the ones it had stay', async () => {
    await signsIn('mallory', STRANGER)
    expect(await hasInstanceAccess('mallory')).toBe(false)
    expect(await statusOf(NETKO.id)).toEqual(['approved'])
    expect(await statusOf(PERSONAL.id)).toEqual(['approved'])
    expect(await statusOf(STRANGER.id)).toEqual(['waiting'])
  })
})

describe('an installation that waits', () => {
  beforeEach(async () => {
    await signsIn('juan', NETKO)
    await signsIn('mallory', STRANGER)
  })

  test('is in nobody’s lists, and says who installed it', async () => {
    expect(await getOrganizationsForUser('mallory')).toEqual([])
    expect(await getRepositoriesForUser('mallory')).toEqual([])
    expect(await isInstallationMember('mallory', STRANGER.id)).toBe(false)
    expect((await getMembers()).map((m) => m.id)).toEqual(['juan'])
    expect(await getInstallations('juan')).toMatchObject([
      { installationId: NETKO.id, status: 'approved', isMine: true, members: 1, repositories: 1 },
      { installationId: STRANGER.id, status: 'waiting', isMine: false, installedBy: 'mallory' },
    ])
  })

  test('GitHub names the installer of an organization in its webhook, and the sync keeps it', async () => {
    const acme: Installed = { id: 8, accountId: 908, login: 'acme', type: 'Organization' }
    await seeInstallation(webhookFrom(acme, 'mallory'))
    await signsIn('mallory', STRANGER, acme)
    const [waiting] = (await getInstallations('juan')).filter((i) => i.installationId === acme.id)
    expect(waiting).toMatchObject({ status: 'waiting', installedBy: 'mallory' })
  })

  test('lets its people in once a member approves it', async () => {
    expect(await decideInstallation('juan', STRANGER.id, true)).toBe('done')
    await signsIn('mallory', STRANGER)
    expect(await hasInstanceAccess('mallory')).toBe(true)
    expect((await getRepositoriesForUser('mallory')).map((r) => r.owner)).toEqual(['mallory'])
    expect(await statusOf(STRANGER.id)).toEqual(['approved'])
  })

  test('stays ignored when it shows up again, and can still be approved', async () => {
    expect(await decideInstallation('juan', STRANGER.id, false)).toBe('done')
    expect(await signsIn('mallory', STRANGER)).toMatchObject({ waiting: [] })
    expect(await statusOf(STRANGER.id)).toEqual(['ignored'])

    await decideInstallation('juan', STRANGER.id, true)
    await signsIn('mallory', STRANGER)
    expect(await hasInstanceAccess('mallory')).toBe(true)
  })

  test('is decided by a member, never by the person who waits', async () => {
    expect(await decideInstallation('mallory', STRANGER.id, true)).toBe('no-standing')
    expect(await hasInstanceAccess('mallory')).toBe(false)
  })

  test('is gone once it is uninstalled', async () => {
    await forgetInstallation(STRANGER.id)
    expect(await statusOf(STRANGER.id)).toEqual([])
    expect(await decideInstallation('juan', STRANGER.id, true)).toBe('unknown')
  })
})

describe('taking an approval back', () => {
  beforeEach(async () => {
    await signsIn('juan', NETKO)
    await signsIn('mallory', STRANGER)
    await decideInstallation('juan', STRANGER.id, true)
    await signsIn('mallory', STRANGER)
    await db.insert(alertRule).values({ installationId: STRANGER.id, name: 'New issues' })
    await db.insert(memoryNote).values({
      installationId: STRANGER.id,
      kind: 'rule',
      body: 'Imports go through the barrel.',
      source: 'human',
    })
  })

  test('closes the door at once and keeps what was set up, with its alerts muted', async () => {
    expect(await getRepositoryWatch('mallory/api')).toMatchObject({ isWatched: true })
    expect(await decideInstallation('juan', STRANGER.id, false)).toBe('done')

    expect(await hasInstanceAccess('mallory')).toBe(false)
    expect(await statusOf(STRANGER.id)).toEqual(['ignored'])
    expect(await getRepositoryWatch('mallory/api')).toMatchObject({ isWatched: false })
    expect((await db.select().from(alertRule)).map((rule) => rule.state)).toEqual(['muted'])
    expect(await db.$count(memoryNote)).toBe(1)

    await signsIn('mallory', STRANGER)
    expect(await hasInstanceAccess('mallory')).toBe(false)
  })

  test('an account that is then reinstalled waits like any other, with what was set up on it', async () => {
    const again = { ...STRANGER, id: 17 }
    await decideInstallation('juan', STRANGER.id, false)
    expect(await signsIn('mallory', again)).toMatchObject({
      organizations: 0,
      repositories: 0,
      waiting: ['mallory'],
    })
    expect(await hasInstanceAccess('mallory')).toBe(false)
    expect(await getInstallationStanding(again.id)).toEqual({ isApproved: false, isKnown: true })
    expect(await getRepositoryWatch('mallory/api')).toMatchObject({ isWatched: false })

    await decideInstallation('juan', again.id, true)
    await signsIn('mallory', again)
    expect(await hasInstanceAccess('mallory')).toBe(true)
    const kept = { installationId: again.id }
    expect(await db.select().from(memoryNote)).toMatchObject([kept])
    expect(await db.select().from(alertRule)).toMatchObject([{ ...kept, state: 'muted' }])
  })

  test('nobody can lock themselves out: it takes a second way in', async () => {
    expect(await decideInstallation('juan', NETKO.id, false)).toBe('no-standing')
    expect(await hasInstanceAccess('juan')).toBe(true)
  })
})

test('a membership in an installation nobody approved is no access, however it got there', async () => {
  await signsIn('juan', NETKO)
  await signsIn('mallory')
  await db
    .insert(organization)
    .values({ installationId: STRANGER.id, login: 'mallory', accountType: 'User' })
  await db.insert(organizationMember).values({ installationId: STRANGER.id, userId: 'mallory' })
  expect(await hasInstanceAccess('mallory')).toBe(false)
  expect(await isInstallationMember('mallory', STRANGER.id)).toBe(false)
  expect((await getMembers()).map((m) => m.id)).toEqual(['juan'])
  expect(await db.$count(repository)).toBe(1)
})
