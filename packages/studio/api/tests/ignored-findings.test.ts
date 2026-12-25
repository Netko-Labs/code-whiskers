import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'

studioEnvConfig.whiskers.internalToken = 'internal-test-token'

const NOTE_ID = '0b9d2b64-5b53-4a3f-9d3c-2a4f2f0e6a11'
let dismissal: { noteId: string | null } | 'brought-back' | null
let published: string[][]

const realService = await import('@code-whiskers/studio-service')
mock.module('@code-whiskers/studio-service', () => ({
  ...realService,
  realtimeBus: { publish: (topics: string[]) => published.push(topics), subscribe: () => () => {} },
  auth: {
    api: {
      getSession: async () => ({
        user: { id: 'juan' },
        session: { expiresAt: '2030-01-01T00:00:00.000Z' },
      }),
    },
  },
  hasInstanceAccess: async () => true,
  dismissFinding: async () => dismissal,
  recordTriageDecision: async () => true,
}))

const { internalRoutes } = await import('../src/routes/internal')
const { triageRoutes } = await import('../src/routes/triage')

const FINDING = { repo: 'netko/api', file: 'src/cart.ts', title: 'Totals skip the last item' }

const post = (path: string, body: unknown) =>
  new Request(`http://studio.test${path}`, {
    method: 'POST',
    headers: { authorization: 'Bearer internal-test-token', 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

beforeEach(() => {
  dismissal = { noteId: NOTE_ID }
  published = []
})

describe('a finding ignored on GitHub', () => {
  const ignore = async (body: unknown) => {
    const answer = await internalRoutes.handle(post('/internal/findings/dismiss', body))
    return [answer.status, answer.ok ? await answer.json() : null]
  }
  const learn = { body: 'Totals skip the last item', actor: 'ana' }

  test('answers with the note that stands with it, and open consoles hear of both', async () => {
    expect(await ignore({ ...FINDING, note: 'ignored by @ana', learn })).toEqual([
      200,
      { ok: true, noteId: NOTE_ID },
    ])
    expect(published).toEqual([['memory']])
  })

  test('from a worker that sends the note on its own is taken as well', async () => {
    dismissal = { noteId: null }
    expect(await ignore({ ...FINDING, note: 'ignored by @ana' })).toEqual([
      200,
      { ok: true, noteId: null },
    ])
    expect(published).toEqual([])
  })

  test('in a repository studio does not know is refused', async () => {
    dismissal = null
    expect(await ignore({ ...FINDING, note: 'ignored by @ana', learn })).toEqual([404, null])
  })

  test('before somebody brought it back is refused too', async () => {
    dismissal = 'brought-back'
    const saidAt = '2026-12-20T10:00:00Z'
    expect(await ignore({ ...FINDING, note: 'ignored by @ana', learn, saidAt })).toEqual([
      409,
      null,
    ])
    expect(published).toEqual([])
  })
})

test('a decision about a finding in the console may move a note, and open consoles hear', async () => {
  const decide = (itemKind: string) => {
    const itemRef = `${FINDING.file}:${FINDING.title}`
    const decision = { scope: FINDING.repo, itemKind, itemRef, status: 'open' }
    return triageRoutes.handle(post('/triage', decision))
  }
  expect((await decide('finding')).status).toBe(200)
  expect(published).toEqual([['memory']])
  expect((await decide('review')).status).toBe(200)
  expect(published).toHaveLength(1)
})
