import { beforeEach, describe, expect, test } from 'bun:test'
import { memoryNote, organization, repository, triageState } from '@code-whiskers/studio-domain'
import { emptyTestDatabase } from '@code-whiskers/test-db'

// First and awaited: everything below opens the database it finds when it is imported.
const { db } = await import('./setup/database')
const { studioEnvConfig } = await import('@code-whiskers/studio-config')
const { internalRoutes } = await import('../src/routes/internal')

studioEnvConfig.whiskers.internalToken = 'internal-test-token'

const API = { id: 10, installationId: 1, owner: 'netko', name: 'api', isWatched: false }
const DISMISSED = 'src/cart.ts:Totals skip the last item'
const LESSON = { kind: 'lesson' as const, body: 'Rounding was wrong here.', source: 'fix' as const }
/** What whiskers calls it: it heard of a rename first, or did not hear of one yet. */
const OTHER_NAME = 'netko/shop-api'

async function ask(path: string, body?: object) {
  const answer = await internalRoutes.handle(
    new Request(`http://studio.test/internal/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        authorization: 'Bearer internal-test-token',
        ...(body && { 'content-type': 'application/json' }),
      },
      body: body && JSON.stringify(body),
    }),
  )
  return answer.ok ? await answer.json() : answer.status
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db
    .insert(organization)
    .values({ installationId: 1, login: 'netko', accountType: 'Organization' })
  await db.insert(repository).values(API)
  await db
    .insert(triageState)
    .values({ scope: 'netko/api', itemKind: 'finding', itemRef: DISMISSED, status: 'dismissed' })
  await db.insert(memoryNote).values({ installationId: 1, repositoryId: API.id, ...LESSON })
})

describe('a repository whiskers and studio know by different names', () => {
  test('is still paused, with its dismissals and its notes', async () => {
    expect(await ask(`repository?repo=${OTHER_NAME}&repositoryId=10`)).toMatchObject({
      isWatched: false,
    })
    expect(await ask(`suppressions?scope=${OTHER_NAME}&repositoryId=10`)).toMatchObject([
      { itemRef: DISMISSED },
    ])
    expect(await ask(`memory?repo=${OTHER_NAME}&repositoryId=10`)).toMatchObject([
      { body: LESSON.body },
    ])
  })

  test('takes what is dismissed and learned on GitHub', async () => {
    const about = { repo: OTHER_NAME, repositoryId: 10 }
    const finding = { file: 'src/cart.ts', title: 'Rounds down', note: 'ignored by @ana' }
    expect(await ask('findings/dismiss', { ...about, ...finding })).toMatchObject({ ok: true })
    const decisions = await db.select().from(triageState)
    expect(decisions.map(({ scope }) => scope)).toEqual(['netko/api', 'netko/api'])

    const other = { ...LESSON, body: 'Taxes were left out here.', actor: 'whiskers' }
    expect(await ask('memory', { ...about, ...other })).toMatchObject({ id: expect.any(String) })
    const notes = await db.select().from(memoryNote)
    expect(notes.map(({ repositoryId }) => repositoryId)).toEqual([API.id, API.id])
  })

  test('goes by whiskers’ name for it from the moment whiskers says so', async () => {
    await db.update(organization).set({ accountId: 901 })
    const netko = { id: 901, login: 'netko', repositories: [{ id: 10, name: 'shop-api' }] }
    expect(await ask('repositories/renamed', { accounts: [netko] })).toEqual({ ok: true })
    expect(await ask(`suppressions?scope=${OTHER_NAME}`)).toMatchObject([{ itemRef: DISMISSED }])
    expect(await ask('suppressions?scope=netko/api')).toEqual([])
    for (const nonsense of [{ id: 'netko' }, { login: '' }]) {
      const accounts = [{ ...netko, ...nonsense }]
      expect(await ask('repositories/renamed', { accounts })).toBe(422)
    }
  })

  test('says that it takes names when it is told none', async () => {
    expect(await ask('repositories/renamed', { accounts: [] })).toEqual({ ok: true })
  })

  test('goes by its name when whiskers sends no id, or one studio never heard of', async () => {
    for (const id of ['', '&repositoryId=99']) {
      expect(await ask(`suppressions?scope=netko/api${id}`)).toMatchObject([{ itemRef: DISMISSED }])
      expect(await ask(`repository?repo=netko/api${id}`)).toMatchObject({ isWatched: false })
      expect(await ask(`repository?repo=${OTHER_NAME}${id}`)).toBe(404)
    }
  })
})
