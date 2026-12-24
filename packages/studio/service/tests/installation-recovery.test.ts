import { beforeEach, describe, expect, test } from 'bun:test'
import { organization, setting } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { sql } from 'drizzle-orm'
import { forgetInstallation, seeInstallation } from '../src/mutations'
import { getInstallationStanding, getInstallations, hasInstanceAccess } from '../src/queries'
import { NETKO, PERSONAL, signsIn, statusOf, webhookFrom } from './support/installed'

beforeEach(async () => {
  await emptyTestDatabase(db)
})

describe('an approved App that is reinstalled', () => {
  const reinstalled = { ...NETKO, id: 11 }
  const uninstalledAt = async () => (await getInstallations('juan')).map((i) => i.uninstalledAt)
  beforeEach(async () => {
    await signsIn('juan', NETKO)
    await signsIn('ana', NETKO)
  })

  test('is still approved under its new id, for everyone who was in', async () => {
    await forgetInstallation(NETKO.id)
    await signsIn('juan', reinstalled)
    expect(await hasInstanceAccess('ana')).toBe(true)
    expect(await getInstallationStanding(reinstalled.id)).toMatchObject({ isApproved: true })
    expect(await statusOf(NETKO.id)).toEqual([])
    expect((await db.select().from(organization)).map((o) => o.installationId)).toEqual([11])
  })

  test('reads as uninstalled until a sync lists it or its new id shows up', async () => {
    await forgetInstallation(NETKO.id)
    expect(await uninstalledAt()).toEqual([expect.any(Date)])
    expect(await hasInstanceAccess('ana')).toBe(true)
    await signsIn('ana', NETKO)
    expect(await uninstalledAt()).toEqual([null])

    await forgetInstallation(NETKO.id)
    await seeInstallation(webhookFrom(reinstalled, 'juan'))
    expect(await uninstalledAt()).toEqual([null])
  })

  test('reads as uninstalled still when a late webhook names the id that is gone', async () => {
    await forgetInstallation(NETKO.id)
    await seeInstallation(webhookFrom(NETKO, 'juan'))
    expect(await uninstalledAt()).toEqual([expect.any(Date)])
  })

  test('is reviewed again from its first webhook, before anyone opens the console', async () => {
    await seeInstallation(webhookFrom(reinstalled, 'juan'))
    expect(await getInstallationStanding(reinstalled.id)).toMatchObject({ isApproved: true })
    await signsIn('juan', reinstalled)
    expect(await statusOf(reinstalled.id)).toEqual(['approved'])
  })
})

describe('an instance nobody can get into any more', () => {
  beforeEach(async () => {
    await signsIn('juan', NETKO)
    // Netko is gone from GitHub, and only a member could approve what juan has instead.
    await signsIn('juan', PERSONAL)
  })

  test('is opened from the database, by the statement docs/architecture.md gives', async () => {
    expect(await hasInstanceAccess('juan')).toBe(false)
    await db.execute(sql`
      update setting set value = value || '2'::jsonb where key = 'github.approved_installations'
    `)
    await signsIn('juan', PERSONAL)
    expect(await hasInstanceAccess('juan')).toBe(true)
    expect(await statusOf(PERSONAL.id)).toEqual(['approved'])
  })

  test('is not opened by dropping the list: it is written again as it was', async () => {
    await db.delete(setting)
    await signsIn('juan', PERSONAL)
    expect(await hasInstanceAccess('juan')).toBe(false)
  })
})
