import { beforeEach, describe, expect, test } from 'bun:test'
import {
  organization,
  organizationMember,
  SavedQueryCreateSchema,
  SavedQueryUpdateSchema,
  savedQuery,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eq } from 'drizzle-orm'
import { forgetInstallation, saveGithubSnapshot } from '../src/mutations'
import {
  createSavedQuery,
  deleteSavedQuery,
  getSavedQueries,
  updateSavedQuery,
} from '../src/saved-queries'

const NETKO = 1
const ACME = 2
const VIEW = {
  name: 'Checkout errors',
  section: 'issues',
  params: { environment: 'production', mine: '1', scope: 'acme/web' },
}

const viewOf = (patch: Record<string, unknown> = {}) =>
  SavedQueryCreateSchema.parse({ ...VIEW, ...patch })

async function save(owner: string, patch: Record<string, unknown> = {}): Promise<string> {
  const created = await createSavedQuery(owner, viewOf(patch))
  if (!created) throw new Error('not saved')
  return created.id
}

/** The way a request takes: a patch the schema refuses never gets to the view. */
const change = (owner: string, id: string, patch: Record<string, unknown>) =>
  updateSavedQuery(owner, id, SavedQueryUpdateSchema.parse(patch))

const namesFor = async (userId: string) => (await getSavedQueries(userId)).map((view) => view.name)

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db.insert(user).values(
    ['juan', 'mina', 'ana'].map((id) => ({
      id,
      name: id.toUpperCase(),
      email: `${id}@netko.test`,
    })),
  )
  await db.insert(organization).values([
    { installationId: NETKO, accountId: 900, login: 'netko', accountType: 'Organization' },
    { installationId: ACME, accountId: 901, login: 'acme', accountType: 'Organization' },
  ])
  await db.insert(organizationMember).values([
    { installationId: NETKO, userId: 'juan' },
    { installationId: NETKO, userId: 'mina' },
    { installationId: ACME, userId: 'ana' },
  ])
})

describe('who sees a view', () => {
  test('a private one is its owner’s alone', async () => {
    await save('juan')
    expect(await namesFor('juan')).toEqual(['Checkout errors'])
    expect(await namesFor('mina')).toEqual([])
  })

  test('a shared one opens for its team, says whose it is, and for nobody else', async () => {
    await save('juan', { isShared: true, installationId: NETKO })
    expect(await getSavedQueries('mina')).toMatchObject([
      {
        name: 'Checkout errors',
        params: VIEW.params,
        isMine: false,
        ownerName: 'JUAN',
        isShared: true,
        organization: 'netko',
      },
    ])
    expect(await namesFor('ana')).toEqual([])
    const [own] = await getSavedQueries('juan')
    expect(own?.isMine).toBe(true)
    expect(own).not.toHaveProperty('userId')
  })

  test('a team set without the switch shares nothing', async () => {
    await save('juan', { installationId: NETKO })
    expect(await namesFor('mina')).toEqual([])
  })

  test('their own come first, then the team’s, newest first in each', async () => {
    const at = (name: string, day: number) =>
      db
        .update(savedQuery)
        .set({ createdAt: new Date(`2026-01-0${day}`) })
        .where(eq(savedQuery.name, name))
    await save('mina', { name: 'team old', isShared: true, installationId: NETKO })
    await save('mina', { name: 'team new', isShared: true, installationId: NETKO })
    await save('juan', { name: 'mine old' })
    await save('juan', { name: 'mine new' })
    await at('team old', 5)
    await at('team new', 6)
    await at('mine old', 1)
    await at('mine new', 2)
    expect(await namesFor('juan')).toEqual(['mine new', 'mine old', 'team new', 'team old'])
  })
})

describe('who changes a view', () => {
  test('only the owner: a teammate it is shared with neither edits nor deletes it', async () => {
    const id = await save('juan', { isShared: true, installationId: NETKO })
    expect(await updateSavedQuery('mina', id, { name: 'Mine now' })).toBe('missing')
    expect(await deleteSavedQuery('mina', id)).toBe(false)
    expect(await namesFor('juan')).toEqual(['Checkout errors'])
    expect(await updateSavedQuery('juan', id, { name: 'Pay' })).toBe('done')
    expect(await deleteSavedQuery('juan', id)).toBe(true)
    expect(await namesFor('juan')).toEqual([])
  })

  test('nobody shares with a team they do not belong to', async () => {
    const foreign = { isShared: true, installationId: ACME }
    expect(await createSavedQuery('juan', viewOf(foreign))).toBeNull()
    const id = await save('juan')
    expect(await updateSavedQuery('juan', id, foreign)).toBe('not-a-member')
    expect(await namesFor('ana')).toEqual([])
    const kept = await save('juan', { installationId: NETKO })
    await db.delete(organizationMember).where(eq(organizationMember.userId, 'juan'))
    expect(await change('juan', kept, { isShared: true })).toBe('not-a-member')
    expect(await namesFor('mina')).toEqual([])
  })

  test('sharing needs a team, and the one the view already has will do', async () => {
    const id = await save('juan')
    expect(await change('juan', id, { isShared: true })).toBe('no-team')
    expect(await change('juan', id, { installationId: NETKO })).toBe('done')
    expect(await namesFor('mina')).toEqual([])
    expect(await change('juan', id, { isShared: true })).toBe('done')
    expect(await namesFor('mina')).toEqual(['Checkout errors'])
    expect(await change('juan', id, { installationId: null })).toBe('no-team')
    expect(await namesFor('mina')).toEqual(['Checkout errors'])
  })

  test('whoever left the team stops changing what it opens, and can still take it back', async () => {
    const id = await save('juan', { isShared: true, installationId: NETKO })
    await db.delete(organizationMember).where(eq(organizationMember.userId, 'juan'))
    expect(await updateSavedQuery('juan', id, { name: 'Look here' })).toBe('not-a-member')
    expect(await updateSavedQuery('juan', id, { params: { q: 'x' } })).toBe('not-a-member')
    expect(await namesFor('mina')).toEqual(['Checkout errors'])
    expect(await updateSavedQuery('juan', id, { isShared: false, installationId: null })).toBe(
      'done',
    )
    expect(await updateSavedQuery('juan', id, { name: 'Mine again' })).toBe('done')
    expect(await namesFor('mina')).toEqual([])
  })

  test('whoever left the team can give it to another of theirs, renamed at once', async () => {
    const id = await save('juan', { isShared: true, installationId: NETKO })
    await db
      .update(organizationMember)
      .set({ installationId: ACME })
      .where(eq(organizationMember.userId, 'juan'))
    const elsewhere = { name: 'Pay', isShared: true, installationId: ACME }
    expect(await change('juan', id, elsewhere)).toBe('done')
    expect(await namesFor('ana')).toEqual(['Pay'])
    expect(await namesFor('mina')).toEqual([])
  })

  test('taking it back hides it from the team', async () => {
    const id = await save('juan', { isShared: true, installationId: NETKO })
    await updateSavedQuery('juan', id, { isShared: false, installationId: null })
    expect(await namesFor('mina')).toEqual([])
    expect(await namesFor('juan')).toEqual(['Checkout errors'])
  })

  test('new filters replace what a view from before params kept in columns', async () => {
    const id = await save('juan', { params: {}, tab: 2, query: 'boom', service: 'api' })
    await updateSavedQuery('juan', id, { params: { q: 'pay' } })
    expect((await getSavedQueries('juan'))[0]).toMatchObject({
      params: { q: 'pay' },
      tab: 0,
      query: null,
      service: null,
    })
  })
})

describe('when the installation changes', () => {
  test('a reinstall keeps the view shared with the same team', async () => {
    await save('juan', { isShared: true, installationId: NETKO })
    const reinstalled = {
      installationId: 3,
      accountId: 900,
      login: 'netko',
      accountType: 'Organization' as const,
    }
    await saveGithubSnapshot('juan', {
      organizations: [reinstalled],
      repositories: [],
      installed: [],
      unreadInstallationIds: [],
    })
    expect(await getSavedQueries('mina')).toMatchObject([{ installationId: 3, isShared: true }])
  })

  test('an uninstall hides it from the team; its owner stops sharing it, then changes it', async () => {
    const id = await save('juan', { isShared: true, installationId: NETKO })
    await forgetInstallation(NETKO)
    for (const member of ['juan', 'mina']) {
      await saveGithubSnapshot(member, {
        organizations: [],
        repositories: [],
        installed: [],
        unreadInstallationIds: [],
      })
    }
    expect(await namesFor('mina')).toEqual([])
    expect(await change('juan', id, { name: 'Pay' })).toBe('not-a-member')
    expect(await change('juan', id, { isShared: false, installationId: null })).toBe('done')
    expect(await change('juan', id, { name: 'Pay' })).toBe('done')
    expect(await namesFor('juan')).toEqual(['Pay'])
  })

  test('a deleted installation leaves it to its owner, who can still change it', async () => {
    const id = await save('juan', { isShared: true, installationId: NETKO })
    await db.delete(organization).where(eq(organization.installationId, NETKO))
    expect(await getSavedQueries('juan')).toMatchObject([{ organization: null }])
    expect(await namesFor('mina')).toEqual([])
    expect(await change('juan', id, { name: 'Pay', params: { q: 'pay' } })).toBe('done')
    expect(await change('juan', id, { isShared: true })).toBe('no-team')
    expect(await getSavedQueries('juan')).toMatchObject([{ name: 'Pay', params: { q: 'pay' } }])
  })
})
