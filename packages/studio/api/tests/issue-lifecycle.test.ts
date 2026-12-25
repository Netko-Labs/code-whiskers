import { beforeEach, describe, expect, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { busInto, fakeService, signedInAs } from './support/service'

// Config is parsed once per process; another test file may have loaded it first.
studioEnvConfig.whiskers.internalToken = 'internal-test-token'

const ISSUE_ID = '6762076c-880a-40ba-ac33-2830f16207d5'
const published: string[][] = []
const transitions: unknown[] = []
const lifecycles: unknown[] = []
const deletions: unknown[] = []
const recentReads: { userId: string; limit: number }[] = []
let sessionUser: { id: string } | null = null

await fakeService({
  realtimeBus: busInto(published),
  auth: signedInAs(() => sessionUser),
  acceptIssueTransition: async (body: { eventId?: string }) => {
    if (body.eventId === 'lost') throw new Error('connection lost')
    transitions.push(body)
    return body.eventId !== 'known'
  },
  setIssueLifecycle: async (userId: string, body: unknown) => {
    if (userId === 'outsider') return null
    lifecycles.push(body)
    return { issues: [], mirrored: false }
  },
  deleteIssue: async (userId: string, body: { scope: string }) => {
    deletions.push([userId, body])
    return { outsider: 'forbidden', early: 'away', patient: 'going' }[userId] ?? 'gone'
  },
  authorizeTriageScope: async (userId: string, scope: string) =>
    userId === 'outsider' ? null : { scope, installationId: null },
  getTriageActivity: async () => [],
  getRecentTriageActivity: async (userId: string, limit: number) => {
    recentReads.push({ userId, limit })
    return []
  },
})

const { app } = await import('../src/app')
const { internalRoutes } = await import('../src/routes/internal')
const { triageRoutes } = await import('../src/routes/triage')

const transition = { issueId: ISSUE_ID, projectId: 'p1', kind: 'regressed', eventId: 'e1' }

const postTransition = (body: unknown, token?: string) =>
  internalRoutes.handle(
    new Request('http://studio.test/internal/issues/transition', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(token && { authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify(body),
    }),
  )

const postLifecycle = (body: unknown) =>
  triageRoutes.handle(
    new Request('http://studio.test/triage/issues/lifecycle', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )

const postDelete = (body: unknown, headers: Record<string, string> = {}) =>
  app.handle(
    new Request('http://studio.test/api/triage/issues/delete', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    }),
  )

beforeEach(() => {
  sessionUser = null
})

describe('POST /internal/issues/transition', () => {
  test('whiskers reopens an issue, and saying it again is fine too', async () => {
    expect((await postTransition(transition, 'internal-test-token')).status).toBe(200)
    expect(transitions.at(-1)).toEqual(transition)
    const repeated = { ...transition, eventId: 'known' }
    expect((await postTransition(repeated, 'internal-test-token')).status).toBe(200)
  })

  test('what could not be written is not called fine, so whiskers says it again', async () => {
    const lost = { ...transition, eventId: 'lost' }
    expect((await postTransition(lost, 'internal-test-token')).status).toBe(500)
  })

  test('no token, or the wrong one, records nothing', async () => {
    const before = transitions.length
    expect((await postTransition(transition)).status).toBe(401)
    expect((await postTransition(transition, 'internal-test-tokeX')).status).toBe(401)
    expect(transitions).toHaveLength(before)
  })

  test('only a regression or an ended archive is a transition', async () => {
    const body = { ...transition, kind: 'resolved' }
    expect((await postTransition(body, 'internal-test-token')).status).toBe(422)
  })
})

describe('POST /triage/issues/lifecycle', () => {
  const body = {
    scope: 'project:p1',
    issueIds: [ISSUE_ID],
    status: 'archived',
    archive: { mode: 'events', count: 100 },
  }

  test('a signed-out caller is refused', async () => {
    const before = lifecycles.length
    expect((await postLifecycle(body)).status).toBe(401)
    expect(lifecycles).toHaveLength(before)
  })

  test('a member decides, and the response says whether whiskers took it', async () => {
    sessionUser = { id: 'u1' }
    const response = await postLifecycle(body)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ issues: [], mirrored: false })
    expect(lifecycles.at(-1)).toEqual(body)
    expect(published.at(-1)).toEqual(['issues', 'triage'])
  })

  test('a scope the caller cannot triage is forbidden', async () => {
    sessionUser = { id: 'outsider' }
    expect((await postLifecycle(body)).status).toBe(403)
  })

  test('only a project scope can change issues', async () => {
    sessionUser = { id: 'u1' }
    const before = lifecycles.length
    expect((await postLifecycle({ ...body, scope: 'acme/api' })).status).toBe(422)
    expect((await postLifecycle({ ...body, scope: 'project:' })).status).toBe(422)
    expect(lifecycles).toHaveLength(before)
  })

  test('an archive without its count is refused before anything is written', async () => {
    sessionUser = { id: 'u1' }
    const response = await postLifecycle({ ...body, archive: { mode: 'events' } })
    expect(response.status).toBe(422)
  })

  test('so is a count whiskers could never store: it would be sent again for good', async () => {
    sessionUser = { id: 'u1' }
    const before = lifecycles.length
    for (const mode of ['events', 'users']) {
      const archive = { mode, count: 3_000_000_000 }
      expect((await postLifecycle({ ...body, archive })).status).toBe(422)
    }
    const restore = [{ issueId: ISSUE_ID, archiveUntilEvents: 3_000_000_000 }]
    expect((await postLifecycle({ ...body, restore })).status).toBe(422)
    expect(lifecycles).toHaveLength(before)
  })
})

describe('POST /triage/issues/delete', () => {
  const body = { scope: 'project:p1', issueId: ISSUE_ID }

  test('takes a session: a key, of a script or of an agent, is none', async () => {
    expect((await postDelete(body)).status).toBe(401)
    expect((await postDelete(body, { authorization: 'Bearer cw_live' })).status).toBe(401)
    expect(deletions).toEqual([])
  })

  test('is refused when the page that asks is of another origin', async () => {
    sessionUser = { id: 'u1' }
    expect((await postDelete(body, { origin: 'https://elsewhere.example' })).status).toBe(403)
    expect(deletions).toEqual([])
  })

  test('says whether it is gone already', async () => {
    sessionUser = { id: 'u1' }
    const answer = await postDelete(body)
    expect([answer.status, await answer.json()]).toEqual([200, { isGone: true }])
    expect(deletions.at(-1)).toEqual(['u1', body])
    sessionUser = { id: 'patient' }
    expect(await (await postDelete(body)).json()).toEqual({ isGone: false })
  })

  test('knows an issue by its id in capitals too, or its decisions would stay', async () => {
    sessionUser = { id: 'u1' }
    await postDelete({ ...body, issueId: ISSUE_ID.toUpperCase() })
    expect(deletions.at(-1)).toEqual(['u1', body])
  })

  test('is refused without access, and with the reason while whiskers is away', async () => {
    sessionUser = { id: 'outsider' }
    expect((await postDelete(body)).status).toBe(403)
    sessionUser = { id: 'early' }
    const answer = await postDelete(body)
    expect([answer.status, await answer.text()]).toEqual([
      424,
      'Whiskers is not answering. Try again in a moment.',
    ])
  })

  test('takes one issue of one project, and nothing else', async () => {
    sessionUser = { id: 'u1' }
    const before = deletions.length
    const wrong = [{ scope: 'acme/api' }, { issueId: 'all' }, { issueId: [ISSUE_ID, ISSUE_ID] }]
    for (const patch of wrong) {
      expect((await postDelete({ ...body, ...patch })).status).toBe(422)
    }
    expect(deletions).toHaveLength(before)
  })
})

describe('GET /triage/activity', () => {
  const url = `http://studio.test/triage/activity?scope=project:p1&itemKind=issue&itemRef=${ISSUE_ID}`

  test('needs a session', async () => {
    expect((await triageRoutes.handle(new Request(url))).status).toBe(401)
  })

  test('a member reads the timeline', async () => {
    sessionUser = { id: 'u1' }
    const response = await triageRoutes.handle(new Request(url))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([])
  })
})

describe('GET /triage/activity/recent', () => {
  const read = (query = '') =>
    triageRoutes.handle(new Request(`http://studio.test/triage/activity/recent${query}`))

  test('needs a session and reads nothing without one', async () => {
    const before = recentReads.length
    expect((await read()).status).toBe(401)
    expect(recentReads).toHaveLength(before)
  })

  test('reads for the signed-in user with a default limit', async () => {
    sessionUser = { id: 'u1' }
    expect((await read()).status).toBe(200)
    expect(recentReads.at(-1)).toEqual({ userId: 'u1', limit: 40 })
  })

  test('refuses a limit past the cap', async () => {
    sessionUser = { id: 'u1' }
    expect((await read('?limit=500')).status).toBe(422)
    expect((await read('?limit=10')).status).toBe(200)
    expect(recentReads.at(-1)).toEqual({ userId: 'u1', limit: 10 })
  })
})
