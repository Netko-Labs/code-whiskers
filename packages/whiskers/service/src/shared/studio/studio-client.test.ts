import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { fetchMemory } from '../../review'
import { dropStudioCache, postToStudio, readFromStudio } from './studio-client'

const configured = whiskersEnvConfig.app.internalToken

/** What studio answers from now on, by path, and the paths it was asked for. */
let answers: Record<string, unknown>
let asked: string[]
/** The id of the repository each of them was about, in its query or in its body. */
let about: unknown[]

beforeEach(() => {
  whiskersEnvConfig.app.internalToken = 'internal-test-token'
  dropStudioCache('')
  answers = {}
  asked = []
  about = []
  spyOn(globalThis, 'fetch').mockImplementation((async (url: URL, { body }: RequestInit) => {
    const path = url.pathname.replace('/api/internal/', '')
    // What another file announced is sent a second later, which may be now.
    if (path === 'events') return Response.json(null)
    asked.push(path)
    about.push(body ? JSON.parse(String(body)).repositoryId : url.searchParams.get('repositoryId'))
    return Response.json(answers[path] ?? null)
  }) as unknown as typeof fetch)
})
afterEach(() => {
  whiskersEnvConfig.app.internalToken = configured
  dropStudioCache('')
  mock.restore()
})

test('a note taught a moment ago is in the next review, whatever the last one was told', async () => {
  const note = { kind: 'rule', body: 'Money is counted in cents.', paths: [] }
  const read = () => fetchMemory('acme/shop', 'Cart totals', ['src/cart.ts'])
  answers.memory = []
  expect(await read()).toEqual([])
  answers.memory = [{ ...note, id: 'n1', isRepositoryNote: true, rank: 0 }]
  expect(await read()).toMatchObject([note])
})

test('the settings of the reviewer are asked for once a minute, not whenever they are needed', async () => {
  answers.reviewer = { provider: 'openrouter' }
  for (const _ of ['a review', 'an answer']) {
    expect(await readFromStudio<unknown>('reviewer', {}, null)).toMatchObject({
      value: { provider: 'openrouter' },
      isKnown: true,
    })
  }
  expect(asked).toEqual(['reviewer'])
})

test('whatever is about a repository names its id, which studio knows also after a rename', async () => {
  await emptyTestDatabase(db)
  const lastYear = new Date(Date.UTC(2025, 5, 1))
  await db.insert(pullRequestTable).values([
    { owner: 'acme', repo: 'shop', number: 1, repositoryId: 7000, updatedAt: lastYear },
    { owner: 'acme', repo: 'shop', number: 2, repositoryId: 9001 },
    { owner: 'acme', repo: 'shop', number: 3 },
  ])
  await readFromStudio('repository', { repo: 'acme/shop' }, null)
  await readFromStudio('suppressions', { scope: 'acme/shop' }, null)
  await postToStudio('memory', { repo: 'acme/shop' })
  expect(about).toEqual(['9001', '9001', 9001])

  about = []
  await readFromStudio('repository', { repo: 'acme/other' }, null)
  await postToStudio('installations/removed', { installationId: 1 })
  expect(about).toEqual([null, undefined])
})

const ASK_NOBODY = `
  const { postToStudio, readFromStudio } = await import('${import.meta.dir}')
  await readFromStudio('suppressions', { scope: 'acme/shop' }, null)
  await postToStudio('memory', { repo: 'acme/web' })
  await postToStudio('installations/removed', { installationId: 1 })
  process.exit()
`

test('the log says which repository went without an answer', async () => {
  const worker = Bun.spawn([process.execPath, '-e', ASK_NOBODY], {
    env: {
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none',
      INTERNAL_TOKEN: 'internal-test-token',
      WEB_BASE_URL: 'http://127.0.0.1:1',
    },
    stdout: 'pipe',
  })
  const lines = (await new Response(worker.stdout).text()).trim().split('\n')
  expect(
    lines.map((line) => JSON.parse(line)).map(({ path, repository }) => [path, repository]),
  ).toEqual([
    ['suppressions', 'acme/shop'],
    ['memory', 'acme/web'],
    ['installations/removed', undefined],
  ])
})
